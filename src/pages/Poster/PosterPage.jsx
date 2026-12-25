import {Link} from 'react-router';
import {Footer} from '@/layouts/Footer/Footer.jsx';
import {CONTACT_EMAIL} from '@/data/proposal/options.js';
import {formatEuro} from '@shared/proposal/format.js';
import {getProduct} from '@shared/proposal/products.js';
import page from '../Proposal/Proposal.module.scss';
import styles from './Poster.module.scss';

const {amountCents, print} = getProduct('poster');
const price = formatEuro(amountCents);

const MATERIALS = [
    {file: 'droom', name: 'Messing', poem: 'Jan Luyken', alt: 'Messing letters op rode baksteen: Droom is ’t leven, anders niet;'},
    {file: 'meimaand', name: 'Cortenstaal', poem: 'Hendrik Tollens', alt: 'Roestbruine letters op blauw geverfde steen: Maar de Meimaand bragt het leven'},
    {file: 'melopee', name: 'Witte steen', poem: 'Paul van Ostaijen, Melopee', alt: 'Het gedicht Melopee in witte letters op gebarsten rode verf'},
];

const STEPS = [
    'Kies een foto van een muur die iets voor je betekent, of een van onze muren.',
    'Kies een rechtenvrij gedicht of gebruik je eigen tekst.',
    'Zet het op zijn plek en kies verf, messing, cortenstaal of witte steen.',
    'Vul je adres in. De drukker stuurt je poster op.',
];

const QUESTIONS = [
    {
        question: 'Hoe scherp moet mijn foto zijn?',
        answer: 'Een gewone foto van je telefoon is genoeg. Stuur jezelf het origineel en niet een versie uit WhatsApp, '
            + 'want die is verkleind. De maker waarschuwt als je foto te klein is.',
    },
    {
        question: 'Welke gedichten mag ik gebruiken?',
        answer: 'Je eigen gedicht, een gedicht waarvoor je toestemming hebt, of een gedicht van een dichter die langer dan '
            + 'zeventig jaar dood is.',
    },
    {
        question: 'Kan ik mijn poster terugsturen?',
        answer: 'Nee, want hij wordt speciaal voor jou gemaakt. Komt hij beschadigd aan of klopt de druk niet, laat het dan '
            + 'weten. Dan lossen we het op.',
    },
    {
        question: 'Zit er een lijst bij?',
        answer: `Nee. ${print.cm.width} bij ${print.cm.height} cm is een gangbare maat, dus een lijst vind je makkelijk zelf.`,
    },
];

export function PosterPage() {
    return (
        <>
            <main className={page.page}>
                <section className={`${page.hero} ${styles.hero}`}>
                    <div className={page.intro}>
                        <h1>Jouw muur, jouw gedicht, op papier</h1>
                        <p>
                            De gevel van je oude huis, de straat waar je opgroeide of gewoon een mooie muur. Zet er een gedicht
                            op in verf of in letters van messing, staal of steen. Wij laten hem drukken.
                        </p>
                        <p className={page.actions}>
                            <Link className={page.primaryButton} to="/poster/maken">Maak je poster</Link>
                        </p>
                        <p className={page.note}>
                            {print.cm.width} bij {print.cm.height} cm, mat kunstdrukpapier. {price}, inclusief btw en verzending.
                        </p>
                    </div>
                    <div className={styles.lead}>
                        <img
                            src="/beeld/posters/droom.webp"
                            srcSet="/beeld/posters/droom-klein.webp 560w, /beeld/posters/droom.webp 1000w"
                            sizes="(min-width: 960px) 32rem, 80vw"
                            width="1000"
                            height="1500"
                            alt={MATERIALS[0].alt}
                        />
                    </div>
                </section>

                <figure className={styles.detail}>
                    <img
                        src="/beeld/posters/detail.webp"
                        srcSet="/beeld/posters/detail-klein.webp 800w, /beeld/posters/detail.webp 1600w"
                        sizes="100vw"
                        width="1600"
                        height="800"
                        loading="lazy"
                        alt="De letters van dichtbij, met licht op de randen en schaduw op de stenen"
                    />
                    <figcaption>Van dichtbij: het licht valt op de randen en de schaduw loopt over de voegen.</figcaption>
                </figure>

                <section className={page.section}>
                    <h2>Verf of letters die uit de muur komen</h2>
                    <ul className={styles.materials}>
                        {MATERIALS.map(({file, name, poem, alt}) => (
                            <li key={file}>
                                <img
                                    src={`/beeld/posters/${file}-klein.webp`}
                                    width="560"
                                    height="840"
                                    loading="lazy"
                                    alt={alt}
                                />
                                <span>{name}</span>
                                <small>{poem}</small>
                            </li>
                        ))}
                    </ul>
                </section>

                <div className={`${page.section} ${page.split}`}>
                    <section>
                        <h2>Zo maak je hem</h2>
                        <ol className={page.stepList}>
                            {STEPS.map((step) => <li key={step}>{step}</li>)}
                        </ol>
                    </section>
                    <section className={page.price}>
                        <h2>{price}, thuisbezorgd</h2>
                        <p>Je ziet je poster eerst helemaal af. Pas daarna bestel je. We bezorgen in Nederland en België.</p>
                        <p>Bestellen staat nog in de testfase: er wordt niets afgeschreven en niets gedrukt.</p>
                        <p className={page.actions}>
                            <Link className={page.primaryButton} to="/poster/maken">Maak je poster</Link>
                        </p>
                        <p>
                            Kom je er niet uit? Mail{' '}
                            <a href={`mailto:${CONTACT_EMAIL}?subject=Poster`}>{CONTACT_EMAIL}</a>.
                        </p>
                    </section>
                </div>

                <section className={page.section}>
                    <h2>Vragen</h2>
                    {QUESTIONS.map(({question, answer}) => (
                        <details key={question} className={page.question}>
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
