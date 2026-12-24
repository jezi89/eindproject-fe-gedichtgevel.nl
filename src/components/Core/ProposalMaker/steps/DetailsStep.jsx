import {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router';
import {createPreviewPdf, downloadBlob} from '@/services/proposal/previewService.js';
import {placeOrder} from '@/services/proposal/orderService.js';
import {formatEuro} from '@shared/proposal/format.js';
import {getProduct} from '@shared/proposal/products.js';
import {cleanEmail, LIMITS} from '@shared/proposal/schema.js';
import editor from '../../MobileEditor/MobileEditor.module.scss';
import styles from '../ProposalMaker.module.scss';

const PRODUCT = 'muurvoorstel';
const price = formatEuro(getProduct(PRODUCT).amountCents);

/** Meldingen die bij een andere stap horen, met de stap waar je ze oplost. */
const STEP_OF_ERROR = {poem: 'text', author: 'text', rights: 'text', style: 'place', measurements: 'measure'};

export function DetailsStep({proposal, validated, isDemoWall, exportImage, onGoTo}) {
    const {details, updateDetails} = proposal;
    const {errors} = validated;
    const [busy, setBusy] = useState(null); // 'preview' | 'order'
    const [message, setMessage] = useState(null);
    const [missingCheck, setMissingCheck] = useState(0); // telt pogingen met een onvolledig voorstel
    const showsMissing = missingCheck > 0;
    const formRef = useRef(null);
    const [acceptsTerms, setAcceptsTerms] = useState(false);
    const [acceptsDelivery, setAcceptsDelivery] = useState(false);

    const field = (name, props) => ({
        value: details[name],
        onChange: (event) => updateDetails({[name]: event.target.value}),
        ...props,
    });
    const otherSteps = Object.entries(errors).filter(([key]) => STEP_OF_ERROR[key]);
    const isComplete = !Object.keys(errors).length;

    useEffect(() => {
        if (missingCheck) formRef.current.querySelector('[data-missing]')?.scrollIntoView({block: 'center'});
    }, [missingCheck]);

    const run = async (kind, action) => {
        setMessage(null);
        if (!isComplete) {
            setMissingCheck((count) => count + 1);
            return;
        }
        setBusy(kind);
        try {
            await action(await exportImage());
        } catch (error) {
            console.error('Muurvoorstel:', error);
            setMessage(error.message);
        } finally {
            setBusy(null);
        }
    };

    const handlePreview = () => run('preview', async (image) => {
        try {
            downloadBlob(await createPreviewPdf(validated.proposal, image), 'muurvoorstel-voorbeeld.pdf');
        } catch (error) {
            console.error(error);
            throw new Error('Het voorbeeld maken lukt niet. Herlaad de pagina en probeer het opnieuw.');
        }
    });

    const handleOrder = (event) => {
        event.preventDefault();
        run('order', async (image) => {
            const email = cleanEmail(details.email);
            if (!email) throw new Error('Vul een geldig e-mailadres in.');
            if (!acceptsTerms || !acceptsDelivery) throw new Error('Zet eerst de twee vinkjes.');
            window.location.assign(await placeOrder({product: PRODUCT, proposal: validated.proposal, email, image}));
            await new Promise(() => {}); // knop blijft bezig tot de betaalpagina er is
        });
    };

    const errorText = (key) => showsMissing && errors[key] && (
        <span className={styles.fieldError} role="alert" data-missing>{errors[key]}</span>
    );

    return (
        <form ref={formRef} className={styles.fields} onSubmit={handleOrder} noValidate>
            <label>
                Adres van de muur
                <input {...field('place', {maxLength: LIMITS.address, autoComplete: 'street-address'})}/>
                {errorText('place')}
            </label>
            <label>
                Waarom dit gedicht, op deze plek? (mag leeg blijven)
                <textarea rows={4} {...field('motivation', {maxLength: LIMITS.motivation})}/>
            </label>
            <label>
                Je naam
                <input {...field('name', {maxLength: LIMITS.name, autoComplete: 'name'})}/>
                {errorText('name')}
            </label>
            <label>
                Bewonersgroep of organisatie (mag leeg blijven)
                <input {...field('organisation', {maxLength: LIMITS.organisation, autoComplete: 'organization'})}/>
            </label>

            {otherSteps.length > 0 && (
                <ul className={styles.missing} data-missing>
                    {otherSteps.map(([key, text]) => (
                        <li key={key}>
                            <button type="button" className={editor.link} onClick={() => onGoTo(STEP_OF_ERROR[key])}>{text}</button>
                        </li>
                    ))}
                </ul>
            )}

            <button type="button" className={editor.wideButton} onClick={handlePreview} disabled={Boolean(busy)}>
                {busy === 'preview' ? 'Voorbeeld maken...' : 'Gratis voorbeeld downloaden (pdf)'}
            </button>

            <section className={styles.order} aria-labelledby="order-title">
                <h2 id="order-title">Het complete voorstel, {price}</h2>
                <p>
                    Acht pagina&apos;s zonder watermerk. Met maten per regel voor de schilder, een brief en
                    handtekeningenlijst voor de buren en een toestemming voor de eigenaar.
                </p>
                {isDemoWall ? (
                    <p className={styles.result}>
                        Dit is een voorbeeldmuur.{' '}
                        <button type="button" className={styles.textButton} onClick={() => onGoTo('photo')}>Kies een foto van je eigen muur</button>
                        {' '}om te bestellen.
                    </p>
                ) : (
                    <>
                        <label>
                            E-mailadres
                            <input type="email" inputMode="email" {...field('email', {autoComplete: 'email', maxLength: 254})}/>
                        </label>
                        <label className={styles.choice}>
                            <input type="checkbox" checked={acceptsTerms} onChange={(event) => setAcceptsTerms(event.target.checked)}/>
                            <span>Ik ga akkoord met de <Link to="/voorwaarden#muurvoorstel" target="_blank">voorwaarden</Link>.</span>
                        </label>
                        <label className={styles.choice}>
                            <input type="checkbox" checked={acceptsDelivery} onChange={(event) => setAcceptsDelivery(event.target.checked)}/>
                            <span>
                                Ik wil het voorstel meteen kunnen downloaden. Zodra ik dat doe, vervalt mijn bedenktijd van
                                veertien dagen.
                            </span>
                        </label>
                        <button type="submit" className={editor.primaryButton} disabled={Boolean(busy)}>
                            {busy === 'order' ? 'Bestelling plaatsen...' : `Bestellen en betalen, ${price}`}
                        </button>
                    </>
                )}
                {message && <p className={editor.error} role="alert">{message}</p>}
            </section>
        </form>
    );
}
