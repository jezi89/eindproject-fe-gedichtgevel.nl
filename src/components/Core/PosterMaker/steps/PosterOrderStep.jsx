import {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router';
import {placeOrder} from '@/services/proposal/orderService.js';
import {getPosterDpi} from '@/utils/canvas/posterCrop.js';
import {formatEuro} from '@shared/proposal/format.js';
import {getProduct} from '@shared/proposal/products.js';
import {cleanEmail, COUNTRIES} from '@shared/proposal/schema.js';
import editor from '../../MobileEditor/MobileEditor.module.scss';
import maker from '../../ProposalMaker/ProposalMaker.module.scss';
import styles from '../PosterMaker.module.scss';

const PRODUCT = 'poster';
const {amountCents, print} = getProduct(PRODUCT);
const price = formatEuro(amountCents);
const TEXT_ERRORS = ['poem', 'author', 'rights'];
const SOFT_DPI = 100; // daaronder zie je van dichtbij dat de muur zacht wordt

export function PosterOrderStep({order, validated, photo, hasPrintPhoto, letterError, createPrintFile, onGoTo}) {
    const {details, updateDetails} = order;
    const {errors, poster} = validated;
    const [busy, setBusy] = useState(null); // 'file' | 'order'
    const [message, setMessage] = useState(null);
    const [missingCheck, setMissingCheck] = useState(0); // telt pogingen met een onvolledig formulier
    const [acceptsTerms, setAcceptsTerms] = useState(false);
    const [acceptsNoReturn, setAcceptsNoReturn] = useState(false);
    const formRef = useRef(null);
    const showsMissing = missingCheck > 0;
    const textErrors = Object.entries(errors).filter(([key]) => TEXT_ERRORS.includes(key));
    const dpi = photo.sourceHeight ? getPosterDpi(photo.sourceHeight, print.cm.height) : null;

    useEffect(() => {
        if (missingCheck) formRef.current.querySelector('[data-missing]')?.scrollIntoView({block: 'center'});
    }, [missingCheck]);

    const field = (name, props) => ({
        value: details[name],
        onChange: (event) => updateDetails({[name]: event.target.value}),
        ...props,
    });
    const errorText = (key) => showsMissing && errors[key] && (
        <span className={maker.fieldError} role="alert" data-missing>{errors[key]}</span>
    );

    const handleOrder = async (event) => {
        event.preventDefault();
        setMessage(null);
        if (Object.keys(errors).length) {
            setMissingCheck((count) => count + 1);
            return;
        }
        try {
            const email = cleanEmail(details.email);
            if (!email) throw new Error('Vul een geldig e-mailadres in.');
            if (!acceptsTerms || !acceptsNoReturn) throw new Error('Zet eerst de twee vinkjes.');
            setBusy('file');
            const image = await createPrintFile().catch((error) => {
                console.error('Printbestand:', error);
                throw new Error('Het printbestand maken lukt niet op dit apparaat. Probeer het op een computer.');
            });
            setBusy('order');
            window.location.assign(await placeOrder({product: PRODUCT, proposal: poster, email, image}));
            await new Promise(() => {}); // knop blijft bezig tot de betaalpagina er is
        } catch (error) {
            setMessage(error.message);
            setBusy(null);
        }
    };

    if (!hasPrintPhoto) {
        return (
            <>
                <p className={editor.hint}>
                    Na het herladen is je foto niet meer groot genoeg om te drukken. Kies hem opnieuw en zet je gedicht weer
                    op zijn plek. De tekst en je gegevens zijn bewaard.
                </p>
                <button type="button" className={editor.primaryButton} onClick={() => onGoTo('photo')}>Foto opnieuw kiezen</button>
            </>
        );
    }

    if (letterError) {
        return (
            <>
                <p className={editor.error} role="alert">{letterError}</p>
                <button type="button" className={editor.primaryButton} onClick={() => onGoTo('place')}>Letters aanpassen</button>
            </>
        );
    }

    const labels = {file: 'Printbestand maken...', order: 'Bestelling plaatsen...'};
    return (
        <form ref={formRef} className={maker.fields} onSubmit={handleOrder} noValidate>
            <p className={maker.result}>
                Poster van {print.cm.width} bij {print.cm.height} cm op mat kunstdrukpapier, zonder lijst. {price}, inclusief
                btw en verzending.
            </p>
            {dpi < SOFT_DPI && dpi !== null && (
                <p className={maker.missing}>
                    Je foto is klein voor dit formaat. De muur wordt wat zacht, de letters blijven scherp.
                </p>
            )}
            {textErrors.length > 0 && (
                <ul className={maker.missing} data-missing>
                    {textErrors.map(([key, text]) => (
                        <li key={key}>
                            <button type="button" className={editor.link} onClick={() => onGoTo('text')}>{text}</button>
                        </li>
                    ))}
                </ul>
            )}
            <label>
                Naam
                <input {...field('name', {maxLength: 100, autoComplete: 'name'})}/>
                {errorText('name')}
            </label>
            <label>
                Straat en huisnummer
                <input {...field('street', {maxLength: 100, autoComplete: 'street-address'})}/>
                {errorText('street')}
            </label>
            <div className={styles.address}>
                <label>
                    Postcode
                    <input {...field('postalCode', {maxLength: 12, autoComplete: 'postal-code'})}/>
                    {errorText('postalCode')}
                </label>
                <label>
                    Woonplaats
                    <input {...field('city', {maxLength: 50, autoComplete: 'address-level2'})}/>
                    {errorText('city')}
                </label>
            </div>
            <label>
                Land
                <select {...field('country', {autoComplete: 'country'})}>
                    {Object.entries(COUNTRIES).map(([code, {name}]) => <option key={code} value={code}>{name}</option>)}
                </select>
            </label>
            <label>
                E-mailadres
                <input type="email" inputMode="email" {...field('email', {maxLength: 254, autoComplete: 'email'})}/>
            </label>
            <label className={maker.choice}>
                <input type="checkbox" checked={acceptsTerms} onChange={(event) => setAcceptsTerms(event.target.checked)}/>
                <span>Ik ga akkoord met de <Link to="/voorwaarden#poster" target="_blank">voorwaarden</Link>.</span>
            </label>
            <label className={maker.choice}>
                <input type="checkbox" checked={acceptsNoReturn} onChange={(event) => setAcceptsNoReturn(event.target.checked)}/>
                <span>Mijn poster wordt speciaal gemaakt. Ik weet dat ik hem daarom niet kan herroepen.</span>
            </label>
            <button type="submit" className={editor.primaryButton} disabled={Boolean(busy)}>
                {labels[busy] ?? `Bestellen en betalen, ${price}`}
            </button>
            {message && <p className={editor.error} role="alert">{message}</p>}
        </form>
    );
}
