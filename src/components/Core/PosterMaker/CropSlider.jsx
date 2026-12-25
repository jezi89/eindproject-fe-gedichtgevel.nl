import {useEffect, useRef, useState} from 'react';
import {cropPosterPhoto, hasPrintPhoto} from '@/services/poster/posterPhoto.js';
import styles from './PosterMaker.module.scss';

/** Schuift de uitsnede over de eigen foto. */
export function CropSlider({photo, onChange}) {
    const [offset, setOffset] = useState(photo.crop?.offset ?? 0.5);
    const timer = useRef(0);
    useEffect(() => () => clearTimeout(timer.current), []);

    if (!photo.crop?.axis || !hasPrintPhoto(photo)) return null;

    const handleChange = (event) => {
        const next = Number(event.target.value);
        setOffset(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => onChange(cropPosterPhoto(next)), 120);
    };

    return (
        <label className={styles.crop}>
            {photo.crop.axis === 'x' ? 'Uitsnede van links naar rechts' : 'Uitsnede van boven naar onder'}
            <input type="range" min="0" max="1" step="0.01" value={offset} onChange={handleChange}/>
        </label>
    );
}
