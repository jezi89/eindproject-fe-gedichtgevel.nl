import {useCallback, useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import {useMobileDesign} from '@/hooks/canvas/useMobileDesign.js';
import {usePoemGestures} from '@/hooks/canvas/usePoemGestures.js';
import {PROPOSAL_FONTS} from '@/data/proposal/options.js';

const EMPTY_LINES = [' '];

/** Grootste maat waarin de foto helemaal in de beschikbare ruimte past. */
function fitInside(photo, space) {
    if (!photo || !space.width || !space.height) return {width: 0, height: 0};
    const scale = Math.min(space.width / photo.width, space.height / photo.height);
    return {width: Math.round(photo.width * scale), height: Math.round(photo.height * scale)};
}

/** Een gedicht op een muur zetten: wat het muurvoorstel en de poster gemeen hebben. */
export function useWallMaker({poem, canMove = true, walls, baseLayout, draftKey}) {
    const hostRef = useRef(null);
    const spaceRef = useRef(null);
    const [isPlacingCorners, setIsPlacingCorners] = useState(false);
    const [space, setSpace] = useState({width: 0, height: 0});

    // Tijdens het typen loopt de muur achter, zodat het toetsenbord soepel blijft
    const deferredPoem = useDeferredValue(poem);
    const wallPoem = useMemo(() => ({
        ...deferredPoem, lines: deferredPoem.lines.length ? deferredPoem.lines : EMPTY_LINES,
    }), [deferredPoem]);
    const design = useMobileDesign({
        poem: wallPoem, savedState: null, hostRef, availableFonts: PROPOSAL_FONTS, walls, baseLayout, draftKey,
    });
    const {renderer, status, photoInfo, corners, setCorners, update} = design;

    // Zolang niemand het gedicht heeft verplaatst, mag het vanzelf meeschalen
    const isPlacedByHand = useRef(false);
    const placeCorners = useCallback((next) => {
        isPlacedByHand.current = true;
        setCorners(next);
    }, [setCorners]);

    const frame = useMemo(() => fitInside(photoInfo, space), [photoInfo, space]);
    const gestures = usePoemGestures({
        corners, frame, onChange: placeCorners,
        enabled: status === 'ready' && canMove && !isPlacingCorners,
    });

    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => {
            const {width, height} = entry.contentRect;
            setSpace({width, height});
        });
        observer.observe(spaceRef.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (renderer && frame.width) renderer.resize(frame.width, frame.height);
    }, [renderer, frame]);

    // Een ander gedicht heeft een andere vorm en begint daarom weer in het midden.
    // Een verbeterde typefout laat een zelfgekozen plek met rust.
    const previousPoem = useRef(poem);
    useEffect(() => {
        const previous = previousPoem.current;
        if (previous === poem) return;
        previousPoem.current = poem;
        if (previous.id === poem.id && isPlacedByHand.current) return;
        isPlacedByHand.current = false;
        update({placement: null});
    }, [poem, update]);

    return {
        design, wallPoem, hostRef, spaceRef, frame, gestures, placeCorners, isPlacingCorners, setIsPlacingCorners,
        setPhoto: (next) => {
            isPlacedByHand.current = false;
            design.setPhoto(next);
        },
    };
}
