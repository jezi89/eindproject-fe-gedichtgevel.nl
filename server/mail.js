import {formatEuro} from '../shared/proposal/format.js';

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

export const sendPaidMail = (config, {order, orderUrl}) => send(config, {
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
        ...(order.is_test ? ['', 'Dit was een testbestelling. Er is geen geld afgeschreven.'] : []),
    ].join('\n'),
});

export const sendWithdrawnMail = (config, {order}) => send(config, {
    to: order.email,
    subject: `Bestelling ${order.number} is herroepen`,
    text: [
        'Dag,',
        '',
        `Je hebt bestelling ${order.number} (Muurvoorstel voor ${order.proposal.place}) herroepen op`,
        `${new Date(order.withdrawn_at).toLocaleString('nl-NL', {dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Amsterdam'})}.`,
        `Je krijgt ${formatEuro(order.amount_cents)} terug op de rekening waarmee je betaalde.`,
        ...(order.is_test ? ['', 'Dit was een testbestelling. Er is geen geld afgeschreven.'] : []),
    ].join('\n'),
});
