import {useRef, useState} from 'react';
import {WALLS} from '@/data/canvas/mobileEditorOptions.js';
import {prepareOwnPhoto} from '@/utils/canvas/ownPhoto.js';
import styles from '../../MobileEditor/MobileEditor.module.scss';

const HAS_TOUCH = window.matchMedia?.('(pointer: coarse)').matches;

const PROPOSAL_HINT = 'Ga zo recht mogelijk voor de muur staan en zet iets op de foto wat je kunt nameten, zoals een raam of een deur.';

export function PhotoStep({
    photo, onSelect, walls = WALLS, preparePhoto = prepareOwnPhoto, hint = PROPOSAL_HINT,
    wallsHint = 'Nog geen foto? Probeer het eerst op een voorbeeldmuur.', children,
}) {
    const cameraRef = useRef(null);
    const galleryRef = useRef(null);
    const [error, setError] = useState(null);
    const isOwn = photo.source === 'own';

    const handleFile = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = ''; // zodat dezelfde foto nog een keer kan
        if (!file) return;
        setError(null);
        try {
            onSelect(await preparePhoto(file));
        } catch {
            setError('Deze foto is niet te openen. Probeer een JPG of PNG.');
        }
    };

    return (
        <>
            <p className={styles.hint}>{hint}</p>
            <div className={styles.actions}>
                {HAS_TOUCH && (
                    <button type="button" className={isOwn ? styles.button : styles.primaryButton} onClick={() => cameraRef.current.click()}>
                        Maak een foto
                    </button>
                )}
                <button
                    type="button"
                    className={HAS_TOUCH || isOwn ? styles.button : styles.primaryButton}
                    onClick={() => galleryRef.current.click()}
                >
                    {HAS_TOUCH ? 'Kies uit galerij' : 'Kies een foto van de muur'}
                </button>
            </div>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={handleFile}/>
            <input ref={galleryRef} type="file" accept="image/*" hidden onChange={handleFile}/>
            {error && <p className={styles.error} role="alert">{error}</p>}

            {children}

            {(!isOwn || walls !== WALLS) && (
                <>
                    <p className={styles.hint}>{wallsHint}</p>
                    <ul className={styles.walls} aria-label="Voorbeeldmuren">
                        {walls.map((wall) => (
                            <li key={wall.url}>
                                <button
                                    type="button"
                                    className={styles.wall}
                                    aria-label={wall.alt}
                                    aria-pressed={wall.url === photo.url}
                                    onClick={() => onSelect(wall)}
                                >
                                    <img src={wall.thumbnail} alt="" loading="lazy"/>
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </>
    );
}
