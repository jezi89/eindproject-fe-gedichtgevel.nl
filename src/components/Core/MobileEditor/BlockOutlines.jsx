import {toPixels} from '@/utils/canvas/photoPlacement.js';
import styles from './MobileEditor.module.scss';

/** Laat zien welke stukken tekst los te verslepen zijn. */
export function BlockOutlines({blocks, frame, activeBlock}) {
    return (
        <svg className={styles.blockOutlines} width={frame.width} height={frame.height} aria-hidden="true">
            {blocks.map((corners, index) => (
                <polygon
                    key={index}
                    data-active={index === activeBlock || undefined}
                    points={toPixels(corners, frame).map((p) => `${p.x},${p.y}`).join(' ')}
                />
            ))}
        </svg>
    );
}
