import {useCallback, useEffect, useRef, useState} from 'react';

const WAIT = 300; // ms rust voordat we opnieuw tekenen
const DEVICE_ERROR = '3D-letters lukken niet op dit apparaat. Kies verf, of probeer het op een computer.';

/**
 * Tekent de 3D-letters. Tijdens het slepen zie je platte letters; ligt het
 * gedicht even stil, dan komt het echte beeld eroverheen.
 *
 * Pixi 3D wordt pas geladen als iemand een materiaal kiest.
 */
export function useLetterRenderer({design, frame, light}) {
    const {renderer: wall, photo, photoInfo, corners, box, font, letters, status} = design;
    const layerRef = useRef(null);
    const engine = useRef(null);
    const queue = useRef(Promise.resolve());
    const [state, setState] = useState('off'); // 'off' | 'busy' | 'ready' | 'error'
    // Blijft staan tot het wel lukt. Een melding die komt en gaat, verandert telkens de
    // hoogte van het paneel, en dan tekent de muur zich eindeloos opnieuw.
    const [error, setError] = useState(null);
    const isRelief = letters !== 'verf';

    /** Eén tegelijk: een telefoon heeft geen geheugen voor twee tekeningen naast elkaar. */
    const render = useCallback((options) => {
        const next = queue.current.then(async () => {
            engine.current ??= await import('@/services/canvas/reliefRenderer.js')
                .then(({createReliefRenderer}) => createReliefRenderer());
            return engine.current.render(options);
        });
        queue.current = next.catch(() => {});
        return next;
    }, []);

    useEffect(() => () => {
        queue.current.then(() => {
            engine.current?.destroy();
            engine.current = null;
        });
    }, []);

    const photoRef = useRef({url: null, image: null});
    useEffect(() => {
        if (!isRelief || !wall || !corners || !box || !photoInfo || !frame.width || status !== 'ready') {
            setState('off');
            if (!isRelief) setError(null);
            return undefined;
        }
        let cancelled = false;
        setState('busy');
        const timer = setTimeout(async () => {
            try {
                if (photoRef.current.url !== photo.url) {
                    const image = new Image();
                    image.src = photo.url;
                    await image.decode();
                    photoRef.current = {url: photo.url, image};
                }
                if (cancelled) return;
                const lines = wall.getLines();
                if (!lines.some(({text}) => text.trim())) {
                    setState('off');
                    setError(null);
                    return;
                }
                const ratio = Math.min(window.devicePixelRatio || 1, 2);
                const canvas = await render({
                    photo: {...photoInfo, image: photoRef.current.image, focal35: photo.focal35},
                    corners, box, lines, fontName: font, material: letters, light,
                    size: {width: Math.round(frame.width * ratio), height: Math.round(frame.height * ratio)},
                });
                if (cancelled) return;
                layerRef.current?.replaceChildren(canvas);
                setError(null);
                setState('ready');
            } catch (failure) {
                if (cancelled) return;
                const isMissing = failure.name === 'MissingLetterError';
                if (!isMissing) console.error('3D-letters:', failure);
                setError(isMissing ? failure.message : DEVICE_ERROR);
                setState('error');
            }
        }, WAIT);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [isRelief, wall, photo, photoInfo, corners, box, font, letters, light, frame, status, render]);

    return {layerRef, state, error, render};
}
