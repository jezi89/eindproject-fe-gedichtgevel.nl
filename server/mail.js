import {formatEuro} from '../shared/proposal/format.js';
import {getProduct} from '../shared/proposal/products.js';

const TEST_NOTE = ['', 'Dit was een testbestelling. Er is geen geld afgeschreven.'];

/** Verstuurt een gewone tekstmail via Resend. Mislukt dat, dan gaat de bestelling door. */
async function send(config, {to, subject, text}) {
    if (!config.mail) return;
    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {Authorization: `Bearer ${config.mail.key}`, 'Content-Type': 'application/json'},
            body: JSON.stringify({from: config.mail.from, to, subject, text}),
            signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) console.error('Mail niet verstuurd:', response.status);
    } catch (error) {
        console.error('Mail niet verstuurd:', error.message);
    }
}

const sendPosterMail = (config, {order, orderUrl}) => {
    const {name, street, postalCode, city} = order.proposal.recipient;
    return send(config, {
        to: order.email,
        subject: `Je poster is besteld (bestelling ${order.number})`,
        text: [
            'Dag,',
            '',
            `Bedankt voor je bestelling. We laten je poster drukken en sturen hem naar ${name},`,
            `${street}, ${postalCode} ${city}.`,
            '',
            'Hier zie je hoe ver hij is:',
            orderUrl,
            '',
            `Bestelling ${order.number}: ${getProduct(order.product).name}, ${formatEuro(order.amount_cents)} inclusief btw en verzending.`,
            'De poster maken we speciaal voor jou. Daarom kun je hem niet herroepen; daar ging je bij het',
            'bestellen mee akkoord. Komt hij beschadigd aan of klopt de druk niet? Laat het ons weten.',
            ...(order.is_test ? [...TEST_NOTE, 'Er wordt ook niets gedrukt.'] : []),
        ].join('\n'),
    });
};

const sendProposalMail = (config, {order, orderUrl}) => send(config, {
    to: order.email,
    subject: `Je muurvoorstel staat klaar (bestelling ${order.number})`,
    text: [
        'Dag,',
        '',
        `Bedankt voor je bestelling. Je muurvoorstel voor ${order.proposal.place} staat klaar:`,
        orderUrl,
        '',
        'Bewaar deze link. Iedereen met de link kan het voorstel openen.',
        '',
        `Bestelling ${order.number}: Muurvoorstel, ${formatEuro(order.amount_cents)} inclusief btw.`,
        'Je hebt veertien dagen bedenktijd. Die vervalt zodra je het voorstel downloadt; daar ging je bij',
        'het bestellen mee akkoord. Herroepen kan op dezelfde pagina.',
        ...(order.is_test ? TEST_NOTE : []),
    ].join('\n'),
});

export const sendPaidMail = (config, details) => (getProduct(details.order.product).print
    ? sendPosterMail(config, details)
    : sendProposalMail(config, details));

export const sendWithdrawnMail = (config, {order}) => send(config, {
    to: order.email,
    subject: `Bestelling ${order.number} is herroepen`,
    text: [
        'Dag,',
        '',
        `Je hebt bestelling ${order.number} (Muurvoorstel voor ${order.proposal.place}) herroepen op`,
        `${new Date(order.withdrawn_at).toLocaleString('nl-NL', {dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Amsterdam'})}.`,
        `Je krijgt ${formatEuro(order.amount_cents)} terug op de rekening waarmee je betaalde.`,
        ...(order.is_test ? TEST_NOTE : []),
    ].join('\n'),
});
