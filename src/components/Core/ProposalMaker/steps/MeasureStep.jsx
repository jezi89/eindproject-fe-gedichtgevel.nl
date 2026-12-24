import {formatCm} from '@shared/proposal/format.js';
import {LIMITS} from '@shared/proposal/schema.js';
import editor from '../../MobileEditor/MobileEditor.module.scss';
import styles from '../ProposalMaker.module.scss';

export function MeasureStep({reference, measurements, onChange}) {
    const handleChange = (event) => {
        const cm = Number.parseFloat(event.target.value.replace(',', '.'));
        onChange({cm: cm > 0 && cm <= LIMITS.maxCm ? cm : null});
    };
    const body = measurements?.lines.find((line) => line.role === 'line');

    return (
        <>
            <p className={editor.hint}>
                Meet iets op de muur na en leg de lijn er precies overheen. Hoe langer de lijn, hoe beter de maat klopt.
            </p>
            <div className={styles.fields}>
                <label className={styles.inline}>
                    Lengte van de lijn
                    <span>
                        <input
                            type="text"
                            inputMode="decimal"
                            defaultValue={reference.cm ? String(reference.cm).replace('.', ',') : ''}
                            onChange={handleChange}
                            aria-describedby="measure-result"
                        />
                        cm
                    </span>
                </label>
            </div>
            <p id="measure-result" className={styles.result} role="status">
                {measurements
                    ? `Het gedicht wordt ${formatCm(measurements.width)} breed en ${formatCm(measurements.height)} hoog, met hoofdletters van ${formatCm(body.capHeight)}.`
                    : 'Vul de lengte in, dan zie je hoe groot het gedicht wordt.'}
            </p>
        </>
    );
}
