import {LIGHTS, RELIEF_MATERIALS} from '@/data/canvas/relief.js';
import editor from '../MobileEditor/MobileEditor.module.scss';
import styles from './PosterMaker.module.scss';

const CHOICES = [['verf', 'Verf'], ...Object.entries(RELIEF_MATERIALS).map(([id, {name}]) => [id, name])];

/** Verf of 3D-letters, en bij een eigen foto waar de zon staat. */
export function LetterChoice({design}) {
    const {letters, light, photo, update} = design;
    return (
        <>
            <div className={`${editor.paints} ${styles.materials}`} role="group" aria-label="Soort letters">
                {CHOICES.map(([id, name]) => (
                    <button
                        key={id}
                        type="button"
                        className={editor.paint}
                        aria-pressed={id === letters}
                        onClick={() => update({letters: id})}
                    >
                        {name}
                    </button>
                ))}
            </div>
            {letters !== 'verf' && !photo.light && (
                <div className={styles.light}>
                    <span id="light-label">Zon op je foto</span>
                    <div className={editor.paints} role="group" aria-labelledby="light-label">
                        {Object.entries(LIGHTS).map(([id, {name}]) => (
                            <button
                                key={id}
                                type="button"
                                className={editor.paint}
                                aria-pressed={id === light}
                                onClick={() => update({light: id})}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </>
    );
}
