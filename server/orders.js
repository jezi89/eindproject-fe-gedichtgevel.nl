import {randomBytes} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {isUsableImage} from '../shared/proposal/buildPdf.js';
import {getProduct, TERMS_VERSION} from '../shared/proposal/products.js';
import {cleanEmail, validateProposal} from '../shared/proposal/schema.js';
import {ApiError, getConfig} from './config.js';
import {sendPaidMail, sendWithdrawnMail} from './mail.js';
import {createMollie, toCents} from './mollie.js';

const BUCKET = 'proposals';
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const DAY = 24 * 60 * 60 * 1000;
// Rem op volschrijven van de opslag, ruim boven normaal gebruik
const MAX_OPEN_PER_EMAIL = 8;
const MAX_OPEN_PER_HOUR = 120;

const imagePath = (order) => `${order.id}/muur.jpg`;

/** Geeft de data van een Supabase-antwoord, of gooit de fout. */
const unwrap = ({data, error}) => {
    if (error) throw new Error(`Database: ${error.message}`);
    return data;
};

export function createOrderService(config = getConfig()) {
    const db = createClient(config.supabaseUrl, config.supabaseKey, {
        auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    });
    const mollie = createMollie(config);
    const orders = () => db.from('proposal_order');
    const payments = () => db.from('proposal_payment');
    const files = () => db.storage.from(BUCKET);

    async function getOrder(token) {
        const order = TOKEN.test(token ?? '')
            ? unwrap(await orders().select('*').eq('access_token', token).maybeSingle())
            : null;
        if (!order) throw new ApiError(404, 'Deze bestelling bestaat niet. Controleer of de link compleet is.');
        return order;
    }

    async function getImage(order) {
        const {data} = await files().download(imagePath(order));
        return data ? new Uint8Array(await data.arrayBuffer()) : null;
    }

    const getPayments = async (order) => unwrap(
        await payments().select('*').eq('order_id', order.id).order('created_at', {ascending: false})
    );

    async function assertRoom(email) {
        const since = new Date(Date.now() - DAY / 24).toISOString();
        const count = async (query) => {
            const {count: total, error} = await query;
            if (error) throw new Error(`Database: ${error.message}`);
            return total;
        };
        const open = () => orders().select('id', {count: 'exact', head: true}).eq('status', 'open').gte('created_at', since);
        const [mine, all] = await Promise.all([count(open().eq('email', email)), count(open())]);
        if (mine >= MAX_OPEN_PER_EMAIL || all >= MAX_OPEN_PER_HOUR) {
            throw new ApiError(429, 'Er zijn net veel bestellingen gestart. Probeer het over een uur opnieuw.');
        }
    }

    /** Legt de bestelling vast en geeft een tijdelijke link om het beeld te uploaden. */
    async function create(input) {
        const product = getProduct(input?.product);
        if (!product) throw new ApiError(400, 'Dit product bestaat niet.');
        const email = cleanEmail(input.email);
        if (!email) throw new ApiError(400, 'Vul een geldig e-mailadres in.');
        if (input.acceptsTerms !== true || input.acceptsDelivery !== true) {
            throw new ApiError(400, 'Ga eerst akkoord met de voorwaarden en de levering.');
        }
        const {proposal, errors} = validateProposal(input.proposal);
        const [firstError] = Object.values(errors);
        if (firstError) throw new ApiError(400, firstError);
        await assertRoom(email);

        const order = unwrap(await orders().insert({
            access_token: randomBytes(32).toString('base64url'),
            product: input.product,
            amount_cents: product.amountCents,
            is_test: config.isTest,
            email,
            proposal,
            terms_version: TERMS_VERSION,
            delivery_consent_at: new Date().toISOString(),
        }).select().single());
        const upload = unwrap(await files().createSignedUploadUrl(imagePath(order)));
        return {token: order.access_token, upload: {path: upload.path, token: upload.token}};
    }

    /** Start een betaling, of geeft de link van een betaling die nog openstaat. */
    async function startPayment(token, origin) {
        const order = await refresh(await getOrder(token), origin);
        if (order.status !== 'open') throw new ApiError(409, 'Deze bestelling is al betaald.');

        const image = await getImage(order);
        if (!image || !await isUsableImage(image)) {
            throw new ApiError(409, 'De foto is niet goed aangekomen. Plaats de bestelling opnieuw.');
        }

        const [latest] = await getPayments(order);
        const running = latest?.status === 'open' ? await mollie.getPayment(latest.id) : null;
        const runningUrl = running?.status === 'open' && running._links?.checkout?.href;
        if (runningUrl) return {checkoutUrl: runningUrl};

        const payment = await mollie.createPayment({
            order,
            description: `Muurvoorstel, bestelling ${order.number}`,
            redirectUrl: `${origin}/bestelling/${order.access_token}`,
            webhookUrl: config.hasPublicWebhook ? `${origin}/api/payment-webhook` : null,
        });
        unwrap(await payments().insert({
            id: payment.id, order_id: order.id, status: payment.status, amount_cents: order.amount_cents,
        }));
        return {checkoutUrl: payment._links.checkout.href};
    }

    /**
     * Neemt de status van Mollie over. Webhook en bestelpagina komen hier allebei
     * uit, soms tegelijk; alleen de eerste zet de bestelling op betaald.
     */
    async function applyPayment(payment, origin) {
        const known = unwrap(await payments().select('*').eq('id', payment.id).maybeSingle());
        if (!known || payment.metadata?.order_id !== known.order_id) return null;
        if (payment.status !== known.status) {
            unwrap(await payments().update({status: payment.status, updated_at: new Date().toISOString()}).eq('id', known.id));
        }
        if (payment.status !== 'paid') return null;
        if (toCents(payment.amount) !== known.amount_cents) {
            console.error('Bedrag klopt niet bij betaling', payment.id);
            return null;
        }
        const paid = unwrap(await orders()
            .update({status: 'paid', payment_id: payment.id, paid_at: payment.paidAt ?? new Date().toISOString()})
            .eq('id', known.order_id).eq('status', 'open')
            .select().maybeSingle());
        if (paid) {
            await sendPaidMail(config, {order: paid, orderUrl: `${origin}/bestelling/${paid.access_token}`});
            return paid;
        }
        const {payment_id: winner} = unwrap(await orders().select('payment_id').eq('id', known.order_id).single());
        if (winner !== payment.id && !known.refund_id) await refund(known, 'Dubbele betaling');
        return null;
    }

    async function refund(payment, description) {
        const {id} = await mollie.refundPayment({payment, description});
        unwrap(await payments().update({refund_id: id, updated_at: new Date().toISOString()}).eq('id', payment.id));
    }

    /** Vraagt lopende betalingen na, voor als de webhook nog niet binnen is. */
    async function refresh(order, origin) {
        if (order.status !== 'open') return order;
        for (const {id, status} of await getPayments(order)) {
            if (['expired', 'failed', 'canceled'].includes(status)) continue;
            const payment = await mollie.getPayment(id);
            const paid = payment && await applyPayment(payment, origin);
            if (paid) return paid;
        }
        return getOrder(order.access_token);
    }

    const canWithdraw = (order) => order.status === 'paid' && !order.delivered_at
        && Date.now() - new Date(order.paid_at).getTime() < getProduct(order.product).withdrawalDays * DAY;

    /** Wat de klant op de bestelpagina mag zien. */
    async function getView(token, origin) {
        const order = await refresh(await getOrder(token), origin);
        const [latest] = await getPayments(order);
        return {
            number: order.number,
            product: getProduct(order.product)?.name ?? order.product,
            amountCents: order.amount_cents,
            status: order.status,
            paymentStatus: latest?.status ?? null,
            isTest: order.is_test,
            place: order.proposal.place,
            createdAt: order.created_at,
            withdrawnAt: order.withdrawn_at,
            isDelivered: Boolean(order.delivered_at),
            canWithdraw: canWithdraw(order),
        };
    }

    /** Alles voor het pdf. Vanaf de eerste keer geldt het voorstel als geleverd. */
    async function getDelivery(token) {
        const order = await getOrder(token);
        if (order.status !== 'paid') throw new ApiError(402, 'Dit voorstel is nog niet betaald.');
        const image = await getImage(order);
        if (!image) throw new Error(`Beeld ontbreekt bij betaalde bestelling ${order.number}`);
        if (!order.delivered_at) {
            const delivered = unwrap(await orders()
                .update({delivered_at: new Date().toISOString()})
                .eq('id', order.id).eq('status', 'paid')
                .select('id').maybeSingle());
            if (!delivered) throw new ApiError(409, 'Deze bestelling is net herroepen.');
        }
        return {order, image};
    }

    /** Herroepen: eerst vastleggen, dan pas geld terug, zodat downloaden niet meer kan. */
    async function withdraw(token) {
        const order = await getOrder(token);
        if (!canWithdraw(order)) {
            throw new ApiError(409, order.delivered_at
                ? 'Je hebt het voorstel al gedownload. Daarmee is de bedenktijd vervallen.'
                : 'Deze bestelling kun je niet meer herroepen.');
        }
        const withdrawn = unwrap(await orders()
            .update({status: 'withdrawn', withdrawn_at: new Date().toISOString()})
            .eq('id', order.id).eq('status', 'paid').is('delivered_at', null)
            .select().maybeSingle());
        if (!withdrawn) throw new ApiError(409, 'Deze bestelling kun je niet meer herroepen.');

        try {
            const payment = unwrap(await payments().select('*').eq('id', order.payment_id).single());
            await refund(payment, `Herroeping bestelling ${order.number}`);
        } catch (error) {
            // De herroeping zelf blijft staan: de klant heeft zijn recht gebruikt
            console.error('TERUGBETALEN MET DE HAND, bestelling', order.number, error);
        }
        await sendWithdrawnMail(config, {order: withdrawn});
        return withdrawn;
    }

    /** Ruimt onbetaalde bestellingen van een week oud op, met hun foto en adres. */
    async function cleanUp() {
        const before = new Date(Date.now() - 7 * DAY).toISOString();
        const stale = unwrap(await orders().select('id').eq('status', 'open').lt('created_at', before).limit(200));
        if (!stale.length) return 0;
        unwrap(await files().remove(stale.map(imagePath)));
        const removed = unwrap(await orders().delete().in('id', stale.map(({id}) => id)).eq('status', 'open').select('id'));
        return removed.length;
    }

    return {
        create, startPayment, getView, getDelivery, withdraw, cleanUp,
        async handleWebhook(paymentId, origin) {
            const payment = await mollie.getPayment(paymentId);
            if (payment) await applyPayment(payment, origin);
        },
    };
}
