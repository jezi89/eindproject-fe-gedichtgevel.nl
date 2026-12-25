import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useFontManager} from './useFontManager.js';
import {createWallPaintRenderer} from '@/services/canvas/wallPaintRenderer.js';
import {loadDraft, saveDraft} from '@/services/canvas/mobileDraftService.js';
import {BASE_LAYOUT, COLORS, FONTS, PAINTS, WALLS} from '@/data/canvas/mobileEditorOptions.js';
import {
    boxCorners, createProjector, createUnprojector, getDefaultCorners, moveBox, reframe, refit,
    toPixels, toSimilarity, unionBox,
} from '@/utils/canvas/photoPlacement.js';
import {
    getBlocks, getStanzaStarts, getVisiblePoem, MAX_BLOCKS, simplifySelection, toBlockOffsets, toLineOverrides,
} from '@/utils/canvas/poemSelection.js';
import {analyzePoem} from '@/utils/poem/poemStructure.js';
import {calculateOptimalImageRequest} from '@/utils/imageOptimization.js';

const [LIGHT, DARK] = COLORS.map((color) => color.value);
const SITE_FONT = 'Quilty'; // staat al in de eigen stylesheet
const PHOTO_REQUEST_SIZE = 1600;

const getPoemKey = (poem) => `${poem.title}|${poem.author}`;

/** Welke tekst staat in welke blokken; hoort altijd bij precies één selectie. */
function getComposition(poem, selection, stanzas) {
    const visible = getVisiblePoem(poem, selection);
    const blocks = getBlocks(visible, Boolean(selection?.loose), getStanzaStarts(selection, stanzas));
    return {visible, blocks: blocks.slice(0, MAX_BLOCKS)};
}

// Losmaken verandert de tekst niet, dus ook niet de plek
const getTextKey = (selection) => (selection ? [selection.title, selection.author, ...selection.lines].join() : '');

const moveBoxes = (boxes, offsets) => boxes.map((box, i) => moveBox(box, offsets[i] ?? {x: 0, y: 0}));

function getPhotoUrl(photo) {
    // Pexels, Flickr en Commons leveren elk formaat; kies er een voor de telefoon
    return photo.src || photo.url_b
        ? calculateOptimalImageRequest(photo, PHOTO_REQUEST_SIZE, PHOTO_REQUEST_SIZE)
        : photo.url;
}

/** Beginstand: een geopend ontwerp gaat voor een concept, anders een standaardmuur. */
function getInitialDesign(poem, saved) {
    const empty = {
        photo: WALLS[0],
        font: SITE_FONT,
        color: null,
        paint: 'vers',
        layout: BASE_LAYOUT,
        placement: null,
        selection: null,
        offsets: [], // verschuiving per los blok, in de eenheden van het gedicht
    };

    if (saved) {
        return {
            ...empty,
            photo: saved.backgroundImage ?? empty.photo,
            font: saved.currentFontFamily,
            color: saved.fillColor,
            paint: PAINTS[saved.paintStyle] ? saved.paintStyle : 'vers',
            layout: Object.fromEntries(Object.keys(BASE_LAYOUT).map((key) => [key, saved[key]])),
            placement: saved.placement,
            selection: saved.poemSelection,
            offsets: toBlockOffsets(
                getComposition(poem, saved.poemSelection, analyzePoem(poem.lines).stanzas).blocks,
                saved.lineOverrides
            ),
        };
    }

    const draft = loadDraft();
    if (!draft?.photo) return empty;
    // Bij een ander gedicht blijven muur en stijl staan, de plek begint opnieuw
    const isSamePoem = draft.poemKey === getPoemKey(poem);
    const {placement, selection, offsets, ...style} = draft.design;
    return {
        ...empty, ...style, photo: draft.photo,
        ...(isSamePoem && {placement, selection: selection ?? null, offsets: offsets ?? []}),
    };
}

/**
 * Houdt het ontwerp van de mobiele editor bij en stuurt de renderer aan.
 * `placement` ({box, corners}) staat los van de schermmaat, zie photoPlacement.js.
 */
export function useMobileDesign({poem, savedState, hostRef}) {
    const [design, setDesign] = useState(() => getInitialDesign(poem, savedState));
    const [renderer, setRenderer] = useState(null);
    const [generation, setGeneration] = useState(0);
    const [photoInfo, setPhotoInfo] = useState(null);
    const [drawn, setDrawn] = useState(null); // {composition, boxes} van de laatst getekende tekst
    const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
    const {loadFont} = useFontManager();
    const loadFontRef = useRef(loadFont);
    loadFontRef.current = loadFont;

    const {photo, font, layout, placement, paint, selection, offsets} = design;
    const structure = useMemo(() => analyzePoem(poem.lines), [poem]);
    const composition = useMemo(
        () => getComposition(poem, selection, structure.stanzas),
        [poem, selection, structure]
    );
    // Bij een andere tekst moet het gedicht opnieuw passend op de muur
    const placedText = useRef(getTextKey(selection));
    const photoUrl = getPhotoUrl(photo);
    const color = design.color ?? (photoInfo?.luminance > 0.55 ? DARK : LIGHT);

    const update = useCallback((changes) => setDesign((prev) => ({...prev, ...changes})), []);

    useEffect(() => {
        let instance = null;
        let cancelled = false;
        // Terug uit de camera-app kan de telefoon het grafisch geheugen gewist
        // hebben. Dan beginnen we met een vers canvas; het ontwerp blijft staan.
        const canvas = document.createElement('canvas');
        const handleContextLost = () => {
            if (!cancelled) setGeneration((count) => count + 1);
        };
        canvas.addEventListener('webglcontextlost', handleContextLost);
        hostRef.current.append(canvas);

        createWallPaintRenderer(canvas)
            .then((created) => {
                if (cancelled) return created.destroy();
                instance = created;
                setRenderer(created);
            })
            .catch((error) => {
                console.error('Mobiele editor kan niet starten:', error);
                if (!cancelled) setStatus('error');
            });
        return () => {
            cancelled = true;
            instance?.destroy();
            canvas.remove();
            setRenderer(null);
        };
    }, [hostRef, generation]);

    useEffect(() => {
        if (!renderer) return;
        let cancelled = false;
        setStatus('loading');
        renderer.setPhoto(photoUrl)
            .then((info) => {
                if (cancelled || !info) return;
                setPhotoInfo(info);
                setStatus('ready');
            })
            .catch(() => {
                if (!cancelled) setStatus('photo-error');
            });
        return () => {
            cancelled = true;
        };
    }, [renderer, photoUrl]);

    useEffect(() => {
        if (!renderer) return;
        let cancelled = false;
        const ready = font === SITE_FONT
            ? Promise.all(['400', 'bold', 'italic'].map((style) => document.fonts.load(`${style} 16px "${font}"`)))
            : loadFontRef.current(font);
        Promise.resolve(ready).catch(() => null).then(() => {
            if (cancelled) return;
            setDrawn({composition, boxes: renderer.setPoem(composition.visible, composition.blocks, font, layout)});
        });
        return () => {
            cancelled = true;
        };
    }, [renderer, composition, font, layout]);

    // Een ander lettertype geeft een ander tekstvak: het gedicht blijft even groot
    // op dezelfde plek. Andere regels passen we juist opnieuw in op de foto.
    useEffect(() => {
        if (!drawn || !photoInfo) return;
        if (drawn.composition !== composition) return;
        const isNewText = placedText.current !== getTextKey(selection);
        placedText.current = getTextKey(selection);
        setDesign((prev) => {
            const box = unionBox(moveBoxes(drawn.boxes, prev.offsets));
            if (!prev.placement) {
                return {...prev, placement: {box, corners: getDefaultCorners(box, photoInfo)}};
            }
            if (isNewText) return {...prev, placement: refit(prev.placement, box, photoInfo)};
            const old = prev.placement.box;
            const isSameBox = ['x', 'y', 'width', 'height'].every((key) => Math.abs(old[key] - box[key]) < 0.5);
            return isSameBox ? prev : {...prev, placement: reframe(prev.placement, box)};
        });
    }, [drawn, photoInfo, composition, selection]);

    const corners = placement?.corners;
    const blockCorners = useMemo(() => {
        if (!placement || !drawn || drawn.composition !== composition) return null;
        const toPhoto = createProjector(placement.box, placement.corners);
        return moveBoxes(drawn.boxes, offsets).map((box) => boxCorners(box).map(toPhoto));
    }, [placement, drawn, composition, offsets]);

    useEffect(() => {
        if (renderer && blockCorners) renderer.setBlockCorners(blockCorners);
    }, [renderer, blockCorners]);

    useEffect(() => {
        renderer?.setPaint(color, paint);
    }, [renderer, color, paint]);

    useEffect(() => {
        if (!placement) return;
        const timer = setTimeout(() => {
            const {photo: draftPhoto, ...rest} = design;
            saveDraft({poemKey: getPoemKey(poem), photo: draftPhoto, design: rest});
        }, 400);
        return () => clearTimeout(timer);
    }, [design, placement, poem]);

    const setCorners = useCallback((next) => {
        setDesign((prev) => ({...prev, placement: {...prev.placement, corners: next}}));
    }, []);

    const select = useCallback((next) => {
        setDesign((prev) => ({...prev, selection: simplifySelection(poem, next), offsets: []}));
    }, [poem]);

    /** Geeft het losse blok onder een punt op de foto (fracties), of -1. */
    const findBlock = useCallback((point, slop) => {
        if (!selection?.loose || !drawn || !placement) return -1;
        const {x, y} = createUnprojector(placement.box, placement.corners)(point);
        const distances = moveBoxes(drawn.boxes, offsets).map((box) => Math.hypot(
            Math.max(box.x - x, 0, x - box.x - box.width),
            Math.max(box.y - y, 0, y - box.y - box.height)
        ));
        const nearest = Math.min(...distances);
        return nearest <= slop * placement.box.width ? distances.indexOf(nearest) : -1;
    }, [selection, drawn, placement, offsets]);

    /** Schuift één los blok over de muur; `from` en `to` zijn punten op de foto. */
    const moveBlock = useCallback((index, from, to) => {
        if (!drawn) return;
        setDesign((prev) => {
            const toPoem = createUnprojector(prev.placement.box, prev.placement.corners);
            const [start, end] = [toPoem(from), toPoem(to)];
            const next = drawn.boxes.map((_, i) => {
                const offset = prev.offsets[i] ?? {x: 0, y: 0};
                return i === index
                    ? {x: offset.x + end.x - start.x, y: offset.y + end.y - start.y}
                    : offset;
            });
            const box = moveBox(drawn.boxes[index], next[index]);
            const center = createProjector(prev.placement.box, prev.placement.corners)({
                x: box.x + box.width / 2,
                y: box.y + box.height / 2,
            });
            if (center.x < 0 || center.x > 1 || center.y < 0 || center.y > 1) return prev;
            return {...prev, offsets: next, placement: reframe(prev.placement, unionBox(moveBoxes(drawn.boxes, next)))};
        });
    }, [drawn]);

    /** Nieuwe muur, dus de oude plek zegt niets meer. */
    const setPhoto = useCallback((next) => {
        // Dezelfde muur nog eens: er valt niets te laden, dus ook niets te wissen
        if (getPhotoUrl(next) === photoUrl) return;
        setPhotoInfo(null);
        update({photo: next, placement: null});
    }, [update, photoUrl]);

    const resetCorners = useCallback(() => {
        if (placement && photoInfo) setCorners(getDefaultCorners(placement.box, photoInfo));
    }, [placement, photoInfo, setCorners]);

    const isFlat = !placement || !photoInfo
        || Boolean(toSimilarity(placement.box, toPixels(placement.corners, photoInfo)));

    return {
        renderer, status, photoInfo, corners, color, font, paint, photo, isFlat,
        setCorners, setPhoto, resetCorners, update,
        selection, structure, select, findBlock, moveBlock, blockCorners,
        fonts: FONTS.includes(font) ? FONTS : [font, ...FONTS],

        /** Vorm die canvasStateSerializer en de desktop-editor verwachten. */
        getCanvasState: (backgroundImage) => ({
            ...layout,
            backgroundImage,
            currentFontFamily: font,
            fillColor: color,
            lineHeightMultiplier: layout.lineHeight / layout.fontSize,
            poemOffset: {x: 0, y: 0},
            placement,
            paintStyle: paint,
            poemSelection: selection,
            lineOverrides: toLineOverrides(composition.blocks, offsets, composition.visible, layout),
            editor: 'mobile',
        }),
    };
}
