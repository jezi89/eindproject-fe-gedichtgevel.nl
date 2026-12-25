import {useRef, useState} from 'react';
import {usePexelsCollection} from '@/hooks/search/usePexelsCollection.js';
import {WALLS} from '@/data/canvas/mobileEditorOptions.js';
import {prepareOwnPhoto} from '@/utils/canvas/ownPhoto.js';
import styles from '../MobileEditor.module.scss';

const COLLECTION_ID = import.meta.env.VITE_PEXELS_COLLECTION_ID;

const toWall = (photo) => ({
    ...photo,
    url: photo.src.large2x ?? photo.src.original,
    thumbnail: photo.src.medium,
    source: 'pexels',
});

export function WallStep({photo, onSelect}) {
    const cameraRef = useRef(null);
    const galleryRef = useRef(null);
    const [error, setError] = useState(null);
    const {photos} = usePexelsCollection(COLLECTION_ID);
    const walls = [...WALLS, ...photos.filter((item) => item.src).map(toWall)];

    const handleFile = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = ''; // zodat dezelfde foto nog een keer kan
        if (!file) return;
        setError(null);
        try {
            onSelect(await prepareOwnPhoto(file));
        } catch {
            setError('Deze foto is niet te openen. Probeer een JPG of PNG.');
        }
    };

    return (
        <>
            <div className={styles.actions}>
                <button type="button" className={styles.primaryButton} onClick={() => cameraRef.current.click()}>
                    Maak een foto
                </button>
                <button type="button" className={styles.button} onClick={() => galleryRef.current.click()}>
                    Kies uit galerij
                </button>
            </div>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={handleFile}/>
            <input ref={galleryRef} type="file" accept="image/*" hidden onChange={handleFile}/>
            {error && <p className={styles.error} role="alert">{error}</p>}

            <ul className={styles.walls} aria-label="Muren">
                {walls.map((wall) => (
                    <li key={wall.url}>
                        <button
                            type="button"
                            className={styles.wall}
                            aria-label={wall.alt || 'Gevelfoto'}
                            aria-pressed={wall.url === photo.url}
                            onClick={() => onSelect(wall)}
                        >
                            <img src={wall.thumbnail} alt="" loading="lazy"/>
                        </button>
                    </li>
                ))}
            </ul>
        </>
    );
}
