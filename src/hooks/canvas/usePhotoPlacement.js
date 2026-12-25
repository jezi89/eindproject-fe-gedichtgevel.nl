import {useCallback, useEffect, useRef} from 'react';
import {boxCorners, createProjector, toFractions, toPixels, toSimilarity} from '@/utils/canvas/photoPlacement.js';

const SETTLE_TIME = 1000;

const padBox = ({x, y, width, height}, padding) => ({
    x: x - padding,
    y: y - padding,
    // PerspectivePoem rondt zijn vlak op dezelfde manier af
    width: Math.ceil(width + padding * 2),
    height: Math.ceil(height + padding * 2),
});

/**
 * Vertaalt tussen de plek op de foto (opgeslagen) en de positie op dit canvas.
 *
 * Openen: rekent `placement` om naar verschuiving, schaal, draaiing en zo nodig
 * vrije perspectiefhoeken. Bewaren: zet een functie in `getPlacementRef` die
 * de huidige plek weer als fractie van de foto teruggeeft.
 */
export function usePhotoPlacement({
    placement, onSettled, getPlacementRef,
    photo, // {width, height, bounds} van de achtergrond, in viewport-pixels
    bounds, // gemeten tekstvak in de ruimte van het gedicht
    perspectivePadding, basePosition, baseScale, isFontReady,
    transform, // {offset, scale, rotation, freeMode, corners, hasPerspectiveSliders, hasSkew}
    onApply,
}) {
    const onApplyRef = useRef(onApply);
    onApplyRef.current = onApply;
    const onSettledRef = useRef(onSettled);
    onSettledRef.current = onSettled;

    const photoX = photo?.x;
    const photoY = photo?.y;
    const photoWidth = photo?.width;
    const photoHeight = photo?.height;
    const {containerX, containerY} = basePosition;
    const {x: boundsX, y: boundsY, width: boundsWidth, height: boundsHeight} = bounds;

    useEffect(() => {
        if (!placement || !photoWidth || !boundsWidth) return;

        const corners = toPixels(placement.corners, {width: photoWidth, height: photoHeight})
            .map((p) => ({x: p.x + photoX, y: p.y + photoY}));
        const similarity = toSimilarity(placement.box, corners);

        if (similarity) {
            onApplyRef.current({
                offset: {x: similarity.x - containerX, y: similarity.y - containerY},
                scale: similarity.scale / baseScale,
                rotation: similarity.rotation,
                corners: null,
            });
        } else {
            const toCanvas = createProjector(placement.box, corners);
            const scale = Math.hypot(corners[1].x - corners[0].x, corners[1].y - corners[0].y) / placement.box.width;
            const origin = toCanvas({x: 0, y: 0});
            const plane = padBox({x: boundsX, y: boundsY, width: boundsWidth, height: boundsHeight}, perspectivePadding);
            onApplyRef.current({
                offset: {x: origin.x - containerX, y: origin.y - containerY},
                scale: scale / baseScale,
                rotation: 0,
                corners: boxCorners(plane).map(toCanvas).map((p) => ({
                    x: ((p.x - origin.x) / scale - plane.x) / plane.width,
                    y: ((p.y - origin.y) / scale - plane.y) / plane.height,
                })),
            });
        }

        // Lettertype en foto laden na elkaar; daarna is de gebruiker aan zet
        if (!isFontReady) return;
        const timer = setTimeout(() => onSettledRef.current(), SETTLE_TIME);
        return () => clearTimeout(timer);
    }, [
        placement, photoX, photoY, photoWidth, photoHeight, containerX, containerY, baseScale,
        boundsX, boundsY, boundsWidth, boundsHeight, perspectivePadding, isFontReady,
    ]);

    getPlacementRef.current = useCallback(() => {
        // Schuintrekken en de kantelsliders passen niet in vier hoeken van het
        // tekstvak; zulke ontwerpen openen zoals voorheen op canvaspositie.
        if (!photoWidth || !boundsWidth || transform.hasSkew || transform.hasPerspectiveSliders) return null;

        const box = {x: boundsX, y: boundsY, width: boundsWidth, height: boundsHeight};
        const plane = padBox(box, perspectivePadding);
        const flatten = transform.freeMode
            ? createProjector(plane, transform.corners.map((c) => ({
                x: plane.x + c.x * plane.width,
                y: plane.y + c.y * plane.height,
            })))
            : (p) => p;
        const scale = transform.scale * baseScale;
        const cos = Math.cos(transform.rotation) * scale;
        const sin = Math.sin(transform.rotation) * scale;

        const corners = boxCorners(box).map(flatten).map((p) => ({
            x: containerX + transform.offset.x + p.x * cos - p.y * sin - photoX,
            y: containerY + transform.offset.y + p.x * sin + p.y * cos - photoY,
        }));
        return {box, corners: toFractions(corners, {width: photoWidth, height: photoHeight})};
    }, [
        photoX, photoY, photoWidth, photoHeight, containerX, containerY, baseScale,
        boundsX, boundsY, boundsWidth, boundsHeight, perspectivePadding, transform,
    ]);
}
