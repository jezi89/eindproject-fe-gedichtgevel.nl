import {useEffect} from 'react';
import {useFontManager} from '@/hooks/canvas/useFontManager.js';
import {COLORS, PAINTS} from '@/data/canvas/mobileEditorOptions.js';
import styles from '../MobileEditor.module.scss';

const HAS_MOUSE = window.matchMedia?.('(pointer: fine)').matches;

export function PoemStep({design, isPlacingCorners, onTogglePlacingCorners, onChooseOtherPoem, letterChoice}) {
    const {font, fonts, color, paint, letters, isFlat, resetCorners, update} = design;
    const {loadFont} = useFontManager();

    // Elke naam staat in zijn eigen letter, dus die moeten geladen zijn
    useEffect(() => {
        fonts.filter((name) => name !== 'Quilty').forEach((name) => loadFont(name));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (isPlacingCorners) {
        return (
            <>
                <p className={styles.hint}>Sleep de hoeken langs de lijnen van de muur, zoals de voegen of een kozijn.</p>
                <div className={styles.actions}>
                    <button type="button" className={styles.button} onClick={resetCorners} disabled={isFlat}>
                        Recht zetten
                    </button>
                    <button type="button" className={styles.primaryButton} onClick={() => onTogglePlacingCorners(false)}>
                        Klaar
                    </button>
                </div>
            </>
        );
    }

    return (
        <>
            <p className={styles.hint}>
                {HAS_MOUSE ? 'Sleep het gedicht. Scroll om het groter of kleiner te maken.' : 'Sleep, of schaal en draai met twee vingers.'}
            </p>

            <div className={styles.fonts} role="group" aria-label="Lettertype">
                {fonts.map((name) => (
                    <button
                        key={name}
                        type="button"
                        className={styles.font}
                        style={{fontFamily: `"${name}", serif`}}
                        aria-pressed={name === font}
                        onClick={() => update({font: name})}
                    >
                        {name}
                    </button>
                ))}
            </div>

            {letterChoice}

            {letters === 'verf' && (
                <>
                    <div className={styles.colors} role="group" aria-label="Verfkleur">
                        {COLORS.map(({name, value}) => (
                            <button
                                key={value}
                                type="button"
                                className={styles.color}
                                style={{'--paint': value}}
                                aria-label={name}
                                aria-pressed={value === color}
                                onClick={() => update({color: value})}
                            />
                        ))}
                    </div>

                    <div className={styles.paints} role="group" aria-label="Verfstijl">
                        {Object.entries(PAINTS).map(([id, {name}]) => (
                            <button
                                key={id}
                                type="button"
                                className={styles.paint}
                                aria-pressed={id === paint}
                                onClick={() => update({paint: id})}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                </>
            )}

            <div className={styles.links}>
                <button type="button" className={styles.link} onClick={() => onTogglePlacingCorners(true)}>
                    Hoeken op de muur leggen
                </button>
                {onChooseOtherPoem && (
                    <button type="button" className={styles.link} onClick={onChooseOtherPoem}>
                        Ander gedicht
                    </button>
                )}
            </div>
        </>
    );
}
