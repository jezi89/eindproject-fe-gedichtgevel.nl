import {useRef} from 'react';
import {isConvex, toFractions, toPixels} from '@/utils/canvas/photoPlacement.js';
import styles from './MobileEditor.module.scss';

const NAMES = ['linksboven', 'rechtsboven', 'rechtsonder', 'linksonder'];

/** Vier grepen om het gedicht langs de lijnen van een schuine muur te leggen. */
export function CornerHandles({corners, frame, onChange}) {
    const drag = useRef(null);
    const points = toPixels(corners, frame);

    const handleDown = (index) => (event) => {
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        // Onthoud waar je de greep vastpakt; je vinger hoeft niet op de hoek
        drag.current = {
            index,
            dx: points[index].x - event.clientX,
            dy: points[index].y - event.clientY,
        };
    };

    const handleMove = (event) => {
        if (!drag.current) return;
        const {index, dx, dy} = drag.current;
        const next = points.map((p, i) => (i === index
            ? {
                x: Math.min(Math.max(event.clientX + dx, 0), frame.width),
                y: Math.min(Math.max(event.clientY + dy, 0), frame.height),
            }
            : p));
        if (isConvex(next)) onChange(toFractions(next, frame));
    };

    const handleUp = () => {
        drag.current = null;
    };

    return (
        <>
            <svg className={styles.outline} width={frame.width} height={frame.height} aria-hidden="true">
                <polygon points={points.map((p) => `${p.x},${p.y}`).join(' ')}/>
            </svg>
            {points.map((point, index) => (
                <button
                    key={NAMES[index]}
                    type="button"
                    className={styles.handle}
                    style={{transform: `translate(${point.x}px, ${point.y}px)`}}
                    aria-label={`Hoek ${NAMES[index]}`}
                    onPointerDown={handleDown(index)}
                    onPointerMove={handleMove}
                    onPointerUp={handleUp}
                    onPointerCancel={handleUp}
                />
            ))}
        </>
    );
}
