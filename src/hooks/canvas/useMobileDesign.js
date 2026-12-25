import {useCallback, useEffect, useRef, useState} from 'react';
import {useFontManager} from './useFontManager.js';
import {createWallPaintRenderer} from '@/services/canvas/wallPaintRenderer.js';
import {loadDraft, saveDraft} from '@/services/canvas/mobileDraftService.js';
import {BASE_LAYOUT, COLORS, FONTS, PAINTS, WALLS} from '@/data/canvas/mobileEditorOptions.js';
import {boxCorners, createProjector, getDefaultCorners, toFractions, toPixels, toSimilarity} from '@/utils/canvas/photoPlacement.js';
import {RELIEF_MATERIALS} from '@/data/canvas/relief.js';
import {calculateOptimalImageRequest} from '@/utils/imageOptimization.js';

const [LIGHT, DARK] = COLORS.map((color) => color.value);
const SITE_FONT = 'Quilty'; // staat al in de eigen stylesheet
const PHOTO_REQUEST_SIZE = 1600;

const getPoemKey = (poem) => `${poem.title}|${poem.author}`;

function getPhotoUrl(photo) {
    // Pexels, Flickr en Commons leveren elk formaat; kies er een voor de telefoon
    return photo.src || photo.url_b
        ? calculateOptimalImageRequest(photo, PHOTO_REQUEST_SIZE, PHOTO_REQUEST_SIZE)
        : photo.url;
}

/** Beginstand: een geopend ontwerp gaat voor een concept, anders een standaardmuur. */
function getInitialDesign({poem, saved, fonts, walls, baseLayout, draftKey}) {
    const empty = {
        photo: walls[0],
        font: fonts[0],
        color: null,
        paint: 'vers',
        letters: 'verf', // of een materiaal uit RELIEF_MATERIALS
        light: 'links',
        layout: baseLayout,
        placement: null,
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
        };
    }

    const draft = loadDraft(draftKey);
    if (!draft?.photo) return empty;
    // Bij een ander gedicht blijven muur en stijl staan, de plek begint opnieuw
    const isSamePoem = draft.poemKey === getPoemKey(poem);
    return {
        ...empty,
        ...draft.design,
        font: fonts.includes(draft.design.font) ? draft.design.font : fonts[0],
        photo: draft.photo,
        placement: isSamePoem ? draft.design.placement : null,
    };
}

/**
 * Houdt het ontwerp van de mobiele editor bij en stuurt de renderer aan.
 * `placement` ({box, corners}) staat los van de schermmaat, zie photoPlacement.js.
 */
export function useMobileDesign({poem, savedState, hostRef, availableFonts = FONTS, walls = WALLS, baseLayout = BASE_LAYOUT, draftKey}) {
    const [design, setDesign] = useState(() => getInitialDesign({
        poem, saved: savedState, fonts: availableFonts, walls, baseLayout, draftKey,
    }));
    const [renderer, setRenderer] = useState(null);
    const [generation, setGeneration] = useState(0);
    const [photoInfo, setPhotoInfo] = useState(null);
    const [box, setBox] = useState(null);
    const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
    const {loadFont} = useFontManager();
    const loadFontRef = useRef(loadFont);
    loadFontRef.current = loadFont;

    const {photo, font, layout, placement, paint, letters, light} = design;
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
            if (!cancelled) setBox(renderer.setPoem(poem, font, layout));
        });
        return () => {
            cancelled = true;
        };
    }, [renderer, poem, font, layout]);

    // Een ander lettertype geeft een ander tekstvak. Reken de hoeken om, zodat
    // het gedicht even groot en op dezelfde plek blijft in plaats van uit te rekken.
    useEffect(() => {
        if (!box || !photoInfo) return;
        setDesign((prev) => {
            if (!prev.placement) {
                return {...prev, placement: {box, corners: getDefaultCorners(box, photoInfo)}};
            }
            const old = prev.placement.box;
            const isSameBox = ['x', 'y', 'width', 'height'].every((key) => Math.abs(old[key] - box[key]) < 0.5);
            if (isSameBox) return prev;
            const projectPoint = createProjector(old, prev.placement.corners);
            return {...prev, placement: {box, corners: boxCorners(box).map(projectPoint)}};
        });
    }, [box, photoInfo]);

    const corners = placement?.corners;
    useEffect(() => {
        if (renderer && corners && box) renderer.setCorners(corners);
    }, [renderer, corners, box]);

    // Tijdens het slepen staan 3D-letters er even als platte verf in hun eigen tint
    const flatTone = RELIEF_MATERIALS[letters]?.tones[2];
    useEffect(() => {
        renderer?.setPaint(flatTone ?? color, flatTone ? 'vers' : paint);
    }, [renderer, color, paint, flatTone]);

    useEffect(() => {
        if (!placement) return;
        const timer = setTimeout(() => {
            const {photo: draftPhoto, ...rest} = design;
            saveDraft({poemKey: getPoemKey(poem), photo: draftPhoto, design: rest}, draftKey);
        }, 400);
        return () => clearTimeout(timer);
    }, [design, placement, poem, draftKey]);

    const setCorners = useCallback((next) => {
        setDesign((prev) => ({...prev, placement: {...prev.placement, corners: next}}));
    }, []);

    /** Nieuwe muur, dus de oude plek zegt niets meer. */
    const setPhoto = useCallback((next) => {
        // Dezelfde muur nog eens: er valt niets te laden, dus ook niets te wissen
        if (getPhotoUrl(next) === photoUrl) return;
        setPhotoInfo(null);
        update({photo: next, placement: null});
    }, [update, photoUrl]);

    const resetCorners = useCallback(() => {
        if (box && photoInfo) setCorners(getDefaultCorners(box, photoInfo));
    }, [box, photoInfo, setCorners]);

    const isFlat = !placement || !photoInfo
        || Boolean(toSimilarity(placement.box, toPixels(placement.corners, photoInfo)));

    return {
        renderer, status, photoInfo, box, corners, color, font, paint, photo, isFlat, letters, light, layout,
        setCorners, setPhoto, resetCorners, update,
        fonts: availableFonts.includes(font) ? availableFonts : [font, ...availableFonts],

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
            editor: 'mobile',
        }),
    };
}
