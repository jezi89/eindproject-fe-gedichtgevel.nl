import {useCallback, useRef} from 'react';
import {centerOf, scaleAroundCenter, toFractions, toPixels, transformByFingers} from '@/utils/canvas/photoPlacement.js';

const MIN_SIZE = 40; // kleiner dan dit is met een vinger niet meer te pakken
const KEY_STEP = 8;
const WHEEL_SPEED = 0.0012;

const clampToFrame = (corners, frame) => {
    const center = centerOf(corners);
    const dx = Math.min(Math.max(center.x, 0), frame.width) - center.x;
    const dy = Math.min(Math.max(center.y, 0), frame.height) - center.y;
    return corners.map((p) => ({x: p.x + dx, y: p.y + dy}));
};

const hasUsableSize = (corners, frame) => {
    const width = Math.hypot(corners[1].x - corners[0].x, corners[1].y - corners[0].y);
    return width >= MIN_SIZE && width <= frame.width * 4;
};

/**
 * Eén vinger verplaatst het gedicht, twee vingers schalen en draaien het.
 * Met een muis schaalt het scrollwiel.
 * Rekent in schermpixels van het canvas (`frame`), bewaart in fracties van de foto.
 */
export function usePoemGestures({corners, frame, onChange, enabled}) {
    const pointers = useRef(new Map());
    const start = useRef(null);
    const latest = useRef(corners);
    latest.current = corners;

    const positionOf = (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        return {x: event.clientX - rect.left, y: event.clientY - rect.top};
    };

    // Telkens als er een vinger bij komt of weggaat, begint het gebaar opnieuw;
    // anders springt het gedicht.
    const restart = () => {
        start.current = {
            corners: toPixels(latest.current, frame),
            fingers: [...pointers.current.values()].slice(0, 2),
        };
    };

    const onPointerDown = (event) => {
        if (!enabled || !latest.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pointers.current.set(event.pointerId, positionOf(event));
        restart();
    };

    const onPointerMove = (event) => {
        if (!pointers.current.has(event.pointerId) || !start.current) return;
        pointers.current.set(event.pointerId, positionOf(event));
        const fingers = [...pointers.current.values()].slice(0, 2);
        const moved = transformByFingers(start.current.corners, start.current.fingers, fingers);
        if (!hasUsableSize(moved, frame)) return;
        const next = toFractions(clampToFrame(moved, frame), frame);
        latest.current = next;
        onChange(next);
    };

    const onPointerUp = (event) => {
        if (!pointers.current.delete(event.pointerId)) return;
        if (pointers.current.size) restart();
        else start.current = null;
    };

    const onKeyDown = useCallback((event) => {
        if (!enabled || !latest.current) return;
        const move = {
            ArrowLeft: [-KEY_STEP, 0], ArrowRight: [KEY_STEP, 0],
            ArrowUp: [0, -KEY_STEP], ArrowDown: [0, KEY_STEP],
        }[event.key];
        const factor = {'+': 1.05, '=': 1.05, '-': 1 / 1.05}[event.key];
        if (!move && !factor) return;
        event.preventDefault();
        const current = toPixels(latest.current, frame);
        const next = move
            ? current.map((p) => ({x: p.x + move[0], y: p.y + move[1]}))
            : scaleAroundCenter(current, factor);
        if (hasUsableSize(next, frame)) onChange(toFractions(clampToFrame(next, frame), frame));
    }, [enabled, frame, onChange]);

    const onWheel = useCallback((event) => {
        if (!enabled || !latest.current) return;
        const current = toPixels(latest.current, frame);
        const next = scaleAroundCenter(current, Math.exp(-event.deltaY * WHEEL_SPEED));
        if (hasUsableSize(next, frame)) onChange(toFractions(clampToFrame(next, frame), frame));
    }, [enabled, frame, onChange]);

    return {onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onKeyDown, onWheel};
}
