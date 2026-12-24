import {useRef, useState} from 'react';
import editor from '../MobileEditor/MobileEditor.module.scss';
import styles from './ProposalMaker.module.scss';

const ENDS = [
    {id: 'from', label: 'Begin van de gemeten afstand'},
    {id: 'to', label: 'Einde van de gemeten afstand'},
];
const LOUPE = 112;
const ZOOM = 3;
const STEP = 1;

const clamp = (value) => Math.min(Math.max(value, 0), 1);

/** Lijn over iets wat de gebruiker heeft nagemeten, met een loep om precies te mikken. */
export function ReferenceLine({reference, frame, photoUrl, onChange}) {
    const drag = useRef(null);
    const [active, setActive] = useState(null);
    const points = Object.fromEntries(ENDS.map(({id}) => [id, {
        x: reference[id].x * frame.width, y: reference[id].y * frame.height,
    }]));

    const moveTo = (id, x, y) => onChange({[id]: {x: clamp(x / frame.width), y: clamp(y / frame.height)}});

    const handleDown = (id) => (event) => {
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {id, dx: points[id].x - event.clientX, dy: points[id].y - event.clientY};
        setActive(id);
    };
    const handleMove = (event) => {
        if (!drag.current) return;
        const {id, dx, dy} = drag.current;
        moveTo(id, event.clientX + dx, event.clientY + dy);
    };
    const handleUp = () => {
        drag.current = null;
        setActive(null);
    };
    const handleKey = (id) => (event) => {
        const move = {ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP]}[event.key];
        if (!move) return;
        event.preventDefault();
        event.stopPropagation();
        moveTo(id, points[id].x + move[0], points[id].y + move[1]);
    };

    const target = active && points[active];
    // De loep staat aan de kant waar je vinger niet is
    const loupeSide = target && target.x < frame.width / 2 ? {right: 8} : {left: 8};

    return (
        <>
            <svg className={styles.referenceLine} width={frame.width} height={frame.height} aria-hidden="true">
                <line x1={points.from.x} y1={points.from.y} x2={points.to.x} y2={points.to.y}/>
            </svg>
            {ENDS.map(({id, label}) => (
                <button
                    key={id}
                    type="button"
                    className={`${editor.handle} ${styles.referenceEnd}`}
                    style={{transform: `translate(${points[id].x}px, ${points[id].y}px)`}}
                    aria-label={`${label}. Verschuif met de pijltjestoetsen.`}
                    onPointerDown={handleDown(id)}
                    onPointerMove={handleMove}
                    onPointerUp={handleUp}
                    onPointerCancel={handleUp}
                    onKeyDown={handleKey(id)}
                />
            ))}
            {target && (
                <div
                    className={styles.loupe}
                    style={{
                        ...loupeSide,
                        width: LOUPE,
                        height: LOUPE,
                        backgroundImage: `url("${photoUrl}")`,
                        backgroundSize: `${frame.width * ZOOM}px ${frame.height * ZOOM}px`,
                        backgroundPosition: `${LOUPE / 2 - target.x * ZOOM}px ${LOUPE / 2 - target.y * ZOOM}px`,
                    }}
                    aria-hidden="true"
                />
            )}
        </>
    );
}
