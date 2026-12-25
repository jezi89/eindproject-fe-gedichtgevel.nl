import {useEffect} from 'react';
import {Link, useLocation} from 'react-router';
import {Footer} from '@/layouts/Footer/Footer.jsx';
import {FACADES} from '@/data/facades/facades.js';
import {CONTACT_EMAIL} from '@/data/proposal/options.js';
import buttons from '../Proposal/Proposal.module.scss';
import styles from './Facades.module.scss';

function FacadeImage({image, isFirst}) {
    const {file, width, height, alt, credit, creditUrl, licence, licenceUrl, shareAlike} = image;
    return (
        <figure className={styles.figure}>
            <img
                src={`/beeld/gevels/${file}.webp`}
                srcSet={`/beeld/gevels/${file}-klein.webp 800w, /beeld/gevels/${file}.webp 1600w, /beeld/gevels/${file}-groot.webp 2040w`}
                sizes="(min-width: 1400px) 1400px, 100vw"
                width={width}
                height={height}
                alt={alt}
                loading={isFirst ? 'eager' : 'lazy'}
                fetchPriority={isFirst ? 'high' : 'auto'}
            />
            <figcaption>
                Schets op een foto van <a href={creditUrl} target="_blank" rel="noreferrer">{credit}</a>,{' '}
                <a href={licenceUrl} target="_blank" rel="license noreferrer">{licence}</a>, bewerkt.
                {shareAlike && ' De schets heeft dezelfde licentie.'}
            </figcaption>
        </figure>
    );
}

export function FacadesPage() {
    const {hash} = useLocation();

    // De router onthoudt de scrollplek van de vorige pagina
    useEffect(() => {
        const target = FACADES.some(({id}) => `#${id}` === hash) && document.getElementById(hash.slice(1));
        if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
    }, [hash]);

    return (
        <>
            <main className={styles.page}>
                <header className={styles.intro}>
                    <h1>Drie gedichten die er niet altijd zijn</h1>
                    <p>
                        Het eerste bloeit, het tweede brandt alleen &apos;s nachts en het derde lees je alleen in de regen. Het zijn
                        schetsen voor bestaande plekken. De eigenaren en makers weten nog van niets.
                    </p>
                </header>

                {FACADES.map((facade, index) => (
                    <article key={facade.id} id={facade.id} className={styles.facade}>
                        <FacadeImage image={facade.image} isFirst={index === 0}/>
                        <div className={styles.text}>
                            <div className={styles.lead}>
                                <p className={styles.when}>{facade.when}</p>
                                <h2>{facade.place}</h2>
                                <p className={styles.address}>{facade.address}</p>
                                <blockquote>
                                    <p>{facade.poem.map((line) => <span key={line}>{line}</span>)}</p>
                                    <footer>{facade.poet}</footer>
                                </blockquote>
                            </div>
                            <div className={styles.story}>
                                {facade.why.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                                <dl>
                                    {facade.details.map(({term, text}) => (
                                        <div key={term}>
                                            <dt>{term}</dt>
                                            <dd>{text}</dd>
                                        </div>
                                    ))}
                                </dl>
                                <p className={styles.sources}>
                                    Bronnen:{' '}
                                    {facade.sources.map(({label, url}, i) => (
                                        <span key={url}>
                                            {i > 0 && '; '}
                                            <a href={url} target="_blank" rel="noreferrer">{label}</a>
                                        </span>
                                    ))}.
                                </p>
                            </div>
                        </div>
                    </article>
                ))}

                <section className={styles.closing}>
                    <h2>Welke gevel mist een gedicht?</h2>
                    <p>
                        Begin met je eigen muur, of vertel ons over een plek met een verhaal.
                    </p>
                    <p className={styles.actions}>
                        <Link className={buttons.primaryButton} to="/muurvoorstel">Maak een muurvoorstel</Link>
                        <a className={buttons.button} href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Een gevel met een verhaal')}`}>
                            Mail een plek
                        </a>
                    </p>
                </section>
            </main>
            <Footer/>
        </>
    );
}
