import {useCallback, useEffect, useState} from 'react';
import {Link, useParams} from 'react-router';
import {getOrder, getProposalUrl, startPayment, withdrawOrder} from '@/services/proposal/orderService.js';
import {formatDate, formatEuro} from '@shared/proposal/format.js';
import styles from './Proposal.module.scss';

const POLL_TIME = 3000;
const MAX_POLLS = 40; // twee minuten; daarna is de klant weg of de bank stuk
const WAITING = ['open', 'pending', 'authorized'];

/** Stand bij de drukker, in gewone woorden. */
const PRINTING = {title: 'Je poster is besteld', text: 'De drukker heeft je bestelling. Op deze pagina zie je hoe ver hij is.'};
const PRINT_STATUS = {
    in_production: {title: 'Je poster wordt gedrukt', text: 'Zodra hij klaar is, gaat hij op de post.'},
    partially_shipped: {title: 'Je poster is onderweg', text: 'De drukker heeft hem verstuurd.'},
    shipped: {title: 'Je poster is onderweg', text: 'De drukker heeft hem verstuurd.'},
    completed: {title: 'Je poster is verstuurd', text: 'Hij is onderweg of al bezorgd.'},
    on_hold: {title: 'Je poster staat even stil', text: 'Er is iets mis bij de drukker. Neem contact met ons op, dan zoeken we het uit.'},
    paused: {title: 'Je poster staat even stil', text: 'Er is iets mis bij de drukker. Neem contact met ons op, dan zoeken we het uit.'},
    failed: {title: 'Het drukken is mislukt', text: 'Neem contact met ons op. Je krijgt een nieuwe poster of je geld terug.'},
    cancelled: {title: 'Je poster is geannuleerd', text: 'Neem contact met ons op over je betaling.'},
};
const NOT_SENT = {title: 'Je poster is betaald', text: 'We sturen hem naar de drukker. Lukt dat niet meteen, dan proberen we het vandaag of morgen opnieuw.'};
const getPrintStatus = (status) => (status ? PRINT_STATUS[status] ?? PRINTING : NOT_SENT);

export function OrderPage() {
    const {token} = useParams();
    const [order, setOrder] = useState(null);
    const [error, setError] = useState(null);
    const [isMissing, setIsMissing] = useState(false);
    const [polls, setPolls] = useState(0);
    const [isBusy, setIsBusy] = useState(false);
    const [isWithdrawing, setIsWithdrawing] = useState(false);

    const refresh = useCallback(async () => {
        try {
            setOrder(await getOrder(token));
            setError(null);
        } catch (failure) {
            setIsMissing(failure.status === 404);
            setError(failure.message);
        }
    }, [token]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    // De link is de sleutel tot de bestelling; zoekmachines horen hem niet te kennen
    useEffect(() => {
        const meta = document.createElement('meta');
        meta.name = 'robots';
        meta.content = 'noindex';
        document.head.append(meta);
        return () => meta.remove();
    }, []);

    const isWaiting = order?.status === 'open' && WAITING.includes(order.paymentStatus) && polls < MAX_POLLS;
    useEffect(() => {
        if (!isWaiting) return undefined;
        const timer = setTimeout(async () => {
            await refresh();
            setPolls((count) => count + 1);
        }, POLL_TIME);
        return () => clearTimeout(timer);
    }, [isWaiting, polls, refresh]);

    const run = async (action) => {
        setIsBusy(true);
        setError(null);
        try {
            await action();
        } catch (failure) {
            setError(failure.message);
        } finally {
            setIsBusy(false);
        }
    };

    const handlePay = () => run(async () => {
        const {checkoutUrl} = await startPayment(token);
        window.location.assign(checkoutUrl);
        await new Promise(() => {});
    });

    const handleWithdraw = () => run(async () => {
        setOrder(await withdrawOrder(token));
        setIsWithdrawing(false);
    });

    if (!order) {
        return (
            <main className={styles.orderPage}>
                <h1>{error ? 'Je bestelling is niet te openen' : 'Bestelling laden'}</h1>
                {error && <p role="alert">{error}</p>}
                {error && !isMissing && <button type="button" className={styles.button} onClick={refresh}>Opnieuw proberen</button>}
                {isMissing && <Link className={styles.button} to="/">Naar de voorpagina</Link>}
            </main>
        );
    }

    const isPaid = order.status === 'paid';
    const isWithdrawn = order.status === 'withdrawn';
    const isPrint = order.kind === 'print';
    const print = isPrint && isPaid ? getPrintStatus(order.printStatus) : null;
    let title = 'Je bestelling is nog niet betaald';
    if (print) title = print.title;
    else if (isPaid) title = 'Je muurvoorstel staat klaar';
    else if (isWithdrawn) title = 'Je bestelling is herroepen';
    else if (isWaiting) title = 'We wachten op je bank';

    return (
        <main className={styles.orderPage}>
            <h1 role="status">{title}</h1>

            {print && (
                <>
                    <p>{print.text}</p>
                    <p>Bewaar deze pagina als bladwijzer, dan kun je later kijken hoe ver hij is.</p>
                </>
            )}
            {isPaid && !isPrint && (
                <>
                    <p>
                        <a
                            className={styles.primaryButton}
                            href={getProposalUrl(token)}
                            download
                            onClick={() => {
                                setIsWithdrawing(false);
                                setTimeout(refresh, 4000);
                            }}
                        >
                            Download het voorstel (pdf)
                        </a>
                    </p>
                    <p>Bewaar deze pagina als bladwijzer. Je kunt het voorstel hier opnieuw downloaden.</p>
                </>
            )}
            {isWaiting && <p>Dit duurt meestal een paar tellen. Deze pagina ververst vanzelf.</p>}
            {order.status === 'open' && (
                <p>
                    <button type="button" className={isWaiting ? styles.button : styles.primaryButton} onClick={handlePay} disabled={isBusy}>
                        {isWaiting ? 'Terug naar de betaalpagina' : `Betalen, ${formatEuro(order.amountCents)}`}
                    </button>
                </p>
            )}
            {isWithdrawn && (
                <p>
                    Je krijgt {formatEuro(order.amountCents)} terug op de rekening waarmee je betaalde. Het voorstel is niet
                    meer te downloaden.
                </p>
            )}
            {error && <p className={styles.error} role="alert">{error}</p>}

            <dl className={styles.receipt}>
                <div><dt>Bestelling</dt><dd>{order.number}</dd></div>
                <div><dt>Datum</dt><dd>{formatDate(order.createdAt)}</dd></div>
                <div><dt>Product</dt><dd>{order.product}</dd></div>
                {order.place && <div><dt>Muur</dt><dd>{order.place}</dd></div>}
                {order.recipient && (
                    <div>
                        <dt>Bezorgen bij</dt>
                        <dd>
                            {order.recipient.name}<br/>
                            {order.recipient.street}<br/>
                            {order.recipient.postalCode} {order.recipient.city}
                        </dd>
                    </div>
                )}
                <div>
                    <dt>Bedrag</dt>
                    <dd>{formatEuro(order.amountCents)}, inclusief btw{isPrint && ' en verzending'}</dd>
                </div>
                {isWithdrawn && <div><dt>Herroepen op</dt><dd>{formatDate(order.withdrawnAt)}</dd></div>}
            </dl>
            {order.isTest && <p className={styles.testNote}>Dit is een testbestelling. Er is geen echt geld betaald{isPrint && ' en er wordt niets gedrukt'}.</p>}

            {order.canWithdraw && (
                <section className={styles.withdraw}>
                    <h2>Bedenktijd</h2>
                    <p>
                        Je hebt veertien dagen om je te bedenken. Zodra je het voorstel downloadt, vervalt dat.
                    </p>
                    {isWithdrawing ? (
                        <p className={styles.confirm}>
                            <button type="button" className={styles.primaryButton} onClick={handleWithdraw} disabled={isBusy}>
                                Herroeping bevestigen
                            </button>
                            <button type="button" className={styles.button} onClick={() => setIsWithdrawing(false)} disabled={isBusy}>
                                Toch houden
                            </button>
                        </p>
                    ) : (
                        <button type="button" className={styles.button} onClick={() => setIsWithdrawing(true)}>
                            Overeenkomst herroepen
                        </button>
                    )}
                </section>
            )}
            {isPaid && !isPrint && order.isDelivered && (
                <p className={styles.testNote}>Je hebt het voorstel gedownload. Daarmee is de bedenktijd vervallen.</p>
            )}
        </main>
    );
}
