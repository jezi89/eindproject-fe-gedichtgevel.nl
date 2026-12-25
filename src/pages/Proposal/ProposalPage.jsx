import {Link} from 'react-router';
import {Footer} from '@/layouts/Footer/Footer.jsx';
import {FACADES} from '@/data/facades/facades.js';
import {CONTACT_EMAIL} from '@/data/proposal/options.js';
import {formatEuro} from '@shared/proposal/format.js';
import {PRODUCTS} from '@shared/proposal/products.js';
import styles from './Proposal.module.scss';

const price = formatEuro(PRODUCTS.muurvoorstel.amountCents);

const READERS = [
    {who: 'De buren', what: 'Een brief met het beeld erin, en een lijst voor hun handtekeningen.'},
    {who: 'De eigenaar', what: 'Een toestemming om te tekenen, met afspraken over onderhoud en verwijderen.'},
    {who: 'De gemeente', what: 'Het gedicht op de muur, de maten, je toelichting en de rechten op het gedicht.'},
    {who: 'De schilder', what: 'Per regel de hoogte, breedte en plek in centimeters, met kleur en lettertype.'},
];

const PAGES = [
    {file: 'voorblad', alt: 'Voorblad met het gedicht op de muur'},
    {file: 'maten', alt: 'Pagina met de maten op de muur'},
    {file: 'schilder', alt: 'Pagina met maten per regel voor de schilder'},
    {file: 'buren', alt: 'Brief aan de buurt'},
];

const STEPS = [
    'Maak een foto van de muur, met iets erop wat je kunt nameten.',
    'Kies een rechtenvrij gedicht of gebruik je eigen tekst.',
    'Sleep het gedicht op zijn plek en kies letter, kleur en verf.',
    'Meet één afstand op de muur. De app rekent de rest uit.',
    'Vul het adres in en download het voorstel.',
];

const QUESTIONS = [
    {
        question: 'Welke gedichten mag ik gebruiken?',
        answer: 'Je eigen gedicht, een gedicht waarvoor je toestemming hebt, of een gedicht van een dichter die langer dan '
            + 'zeventig jaar dood is. Van die laatste groep staat er een aantal klaar.',
    },
    {
        question: 'Hoe precies zijn de maten?',
        answer: 'Precies genoeg om over te beslissen en een offerte te vragen. Ze hangen af van hoe goed jij meet en mikt. '
            + 'De schilder meet altijd zelf in voordat de verf op de muur gaat.',
    },
    {
        question: 'Krijg ik hiermee een vergunning of subsidie?',
        answer: 'Dat beslist je gemeente. Het voorstel geeft je de stukken waar vaak om gevraagd wordt: een beeld, maten, '
            + 'handtekeningen en toestemming van de eigenaar. Een begroting maak je zelf, met de offerte van de schilder.',
    },
    {
        question: 'Kan ik mijn bestelling annuleren?',
        answer: 'Ja, binnen veertien dagen met één knop op je bestelpagina, zolang je het voorstel niet hebt gedownload.',
    },
];

export function ProposalPage() {
    return (
        <>
            <main className={styles.page}>
                <section className={styles.hero}>
                    <div className={styles.intro}>
                        <h1>Een gedicht op de muur begint met een goed voorstel</h1>
                        <p>
                            Zet een gedicht op een foto van jullie muur en meet één afstand na. Je krijgt een document waarmee
                            je de buren, de eigenaar, de gemeente en de schilder meekrijgt.
                        </p>
                        <p className={styles.actions}>
                            <Link className={styles.primaryButton} to="/muurvoorstel/maken">Maak je voorstel</Link>
                            <a className={styles.button} href="/beeld/muurvoorstel/voorbeeld.pdf" target="_blank" rel="noreferrer">
                                Bekijk een voorbeeld (pdf)
                            </a>
                        </p>
                        <p className={styles.note}>Maken en proberen is gratis. Het complete voorstel kost {price}.</p>
                    </div>
                    <figure className={styles.wall}>
                        <div>
                            <img
                                src="/beeld/muurvoorstel/muur.webp"
                                srcSet="/beeld/muurvoorstel/muur-klein.webp 800w, /beeld/muurvoorstel/muur.webp 1600w"
                                sizes="(min-width: 960px) 60vw, 100vw"
                                width="1600"
                                height="1074"
                                alt="Regels van Hendrik Tollens, geschilderd op de gevel van zijn eigen huis in Rijswijk, 95 cm breed en 200 cm hoog"
                            />
                            <span className={styles.widthLine} aria-hidden="true"><b>95 cm</b></span>
                            <span className={styles.heightLine} aria-hidden="true"><b>200 cm</b></span>
                        </div>
                        <figcaption>
                            Voorbeeld op het Tollenshuis in Rijswijk, de maten zijn geschat. Foto:{' '}
                            <a href="https://commons.wikimedia.org/wiki/File:RM20048_Rijswijk_-_Herenstraat_67.jpg" target="_blank" rel="noreferrer">
                                Michiel1972
                            </a>,{' '}
                            <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="license noreferrer">CC BY-SA 3.0</a>,
                            bewerkt. Het voorbeeld heeft dezelfde licentie.
                        </figcaption>
                    </figure>
                </section>

                <section className={styles.section}>
                    <h2>Eén document voor iedereen die ja moet zeggen</h2>
                    <dl className={styles.readers}>
                        {READERS.map(({who, what}) => (
                            <div key={who}>
                                <dt>{who}</dt>
                                <dd>{what}</dd>
                            </div>
                        ))}
                    </dl>
                    <ul className={styles.pages}>
                        {PAGES.map(({file, alt}) => (
                            <li key={file}>
                                <img src={`/beeld/muurvoorstel/pagina-${file}.webp`} alt={alt} width="560" height="792" loading="lazy"/>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className={styles.section}>
                    <h2>Het hoeft geen verf te zijn</h2>
                    <p>
                        Rozen, neon of letters die pas verschijnen als het regent. We schetsten drie gedichten op plekken waar ze
                        horen. <Link to="/gevels">Bekijk de drie gevels</Link>.
                    </p>
                    <ul className={styles.facades}>
                        {FACADES.map(({id, place, when, image}) => (
                            <li key={id}>
                                <Link to={`/gevels#${id}`}>
                                    <img
                                        src={`/beeld/gevels/${image.file}-klein.webp`}
                                        alt=""
                                        width={image.width}
                                        height={image.height}
                                        loading="lazy"
                                    />
                                    <span>{place}</span>
                                    <small>{when}</small>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>

                <div className={`${styles.section} ${styles.split}`}>
                    <section>
                        <h2>Zo maak je het</h2>
                        <ol className={styles.stepList}>
                            {STEPS.map((step) => <li key={step}>{step}</li>)}
                        </ol>
                    </section>
                    <section className={styles.price}>
                        <h2>{price} per muur, inclusief btw</h2>
                        <p>
                            Je maakt het voorstel eerst helemaal af en downloadt gratis een voorbeeld met watermerk. Pas als het
                            klopt, bestel je de complete versie van acht pagina&apos;s.
                        </p>
                        <p className={styles.actions}>
                            <Link className={styles.primaryButton} to="/muurvoorstel/maken">Maak je voorstel</Link>
                        </p>
                        <p>
                            Kom je er niet uit? Mail{' '}
                            <a href={`mailto:${CONTACT_EMAIL}?subject=Muurvoorstel`}>{CONTACT_EMAIL}</a>.
                        </p>
                    </section>
                </div>

                <section className={styles.section}>
                    <h2>Vragen</h2>
                    {QUESTIONS.map(({question, answer}) => (
                        <details key={question} className={styles.question}>
                            <summary>{question}</summary>
                            <p>{answer}</p>
                        </details>
                    ))}
                </section>
            </main>
            <Footer/>
        </>
    );
}
