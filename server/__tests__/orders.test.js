import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {createClient} from '@supabase/supabase-js';
import * as cleanupApi from '../../api/cleanup.js';
import * as orderApi from '../../api/order.js';
import * as paymentApi from '../../api/payment.js';
import * as proposalApi from '../../api/proposal.js';
import * as webhookApi from '../../api/payment-webhook.js';
import * as withdrawalApi from '../../api/withdrawal.js';
import {createProposal} from '../../shared/__tests__/fixtures.js';
import {createBackend} from '../../tools/proefwinkel.js';

const SITE = 'http://localhost:4173';
let backend;
let env;
let photo;

const post = (api, path, body) => api.POST(new Request(`${SITE}/api/${path}`, {method: 'POST', body: JSON.stringify(body)}));
const get = (api, path, headers) => api.GET(new Request(`${SITE}/api/${path}`, {headers}));
const webhook = (id) => webhookApi.POST(new Request(`${SITE}/api/payment-webhook`, {
    method: 'POST', body: new URLSearchParams({id}),
}));

let buyer = 0;
const createInput = (changes = {}) => {
    buyer += 1;
    return {
        product: 'muurvoorstel', email: `koper${buyer}@voorbeeld.nl`, acceptsTerms: true, acceptsDelivery: true,
        proposal: createProposal(), ...changes,
    };
};

async function placeOrder(input = createInput(), image = photo) {
    const response = await post(orderApi, 'order', input);
    expect(response.status).toBe(201);
    const {token, upload} = await response.json();
    const browser = createClient(env.VITE_SUPABASE_URL, 'sb_publishable_test', {auth: {persistSession: false}});
    const {error} = await browser.storage.from('proposals')
        .uploadToSignedUrl(upload.path, upload.token, new Blob([image], {type: 'image/jpeg'}));
    expect(error).toBeNull();
    return token;
}

async function startPayment(token) {
    const response = await post(paymentApi, 'payment', {token});
    const data = await response.json();
    return {status: response.status, ...data, id: data.checkoutUrl?.split('/').pop()};
}

const view = async (token) => (await get(orderApi, `order?token=${token}`)).json();
const download = (token) => get(proposalApi, `proposal?token=${token}`);

async function buy() {
    const token = await placeOrder();
    const {id} = await startPayment(token);
    backend.setPaymentStatus(id, 'paid');
    return {token, id};
}

beforeAll(async () => {
    photo = await readFile(new URL('./muur.jpg', import.meta.url));
    backend = await createBackend();
    env = {...await backend.start(), CRON_SECRET: 'geheim-voor-de-test'};
    Object.assign(process.env, env);
}, 30000);

afterAll(() => backend.stop());

describe('bestellen', () => {
    it('gaat van bestelling via betaling naar een pdf', async () => {
        const token = await placeOrder();
        expect(await view(token)).toMatchObject({status: 'open', amountCents: 4900, isTest: true, canWithdraw: false});
        expect((await download(token)).status).toBe(402);

        const {id, checkoutUrl} = await startPayment(token);
        expect(checkoutUrl).toContain('/afrekenen/');
        expect(backend.payments.get(id)).toMatchObject({
            amount: {currency: 'EUR', value: '49.00'}, redirectUrl: `${SITE}/bestelling/${token}`,
        });
        backend.setPaymentStatus(id, 'paid');
        expect(await view(token)).toMatchObject({status: 'paid', isDelivered: false, canWithdraw: true});

        const response = await download(token);
        expect(response.headers.get('content-type')).toBe('application/pdf');
        expect(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString()).toBe('%PDF-');
        expect(await view(token)).toMatchObject({isDelivered: true, canWithdraw: false});
    });

    it('rekent altijd de prijs van de server', async () => {
        const token = await placeOrder(createInput({amountCents: 1, amount_cents: 1, proposal: {...createProposal(), amount_cents: 1}}));
        const {id} = await startPayment(token);
        expect(backend.payments.get(id).amount.value).toBe('49.00');
    });

    it.each([
        ['onbekend product', {product: 'constructor'}],
        ['geen e-mail', {email: 'niks'}],
        ['geen akkoord met levering', {acceptsDelivery: 'ja'}],
        ['geen maten', {proposal: createProposal({measurements: null})}],
        ['geen rechten', {proposal: {...createProposal(), poem: {...createProposal().poem, rights: 'weet ik niet'}}}],
        ['leeg voorstel', {proposal: null}],
    ])('weigert: %s', async (_, changes) => {
        const response = await post(orderApi, 'order', createInput(changes));
        expect(response.status).toBe(400);
        expect((await response.json()).error).toBeTruthy();
    });

    it('start geen betaling zonder foto', async () => {
        const {token} = await (await post(orderApi, 'order', createInput())).json();
        expect((await startPayment(token)).status).toBe(409);
    });

    it('start geen betaling met een kapotte foto', async () => {
        const broken = Buffer.concat([photo.subarray(0, 40), Buffer.from([0xff, 0xd9])]);
        expect((await startPayment(await placeOrder(createInput(), broken))).status).toBe(409);
    });

    it('remt wie blijft bestellen zonder te betalen', async () => {
        const input = createInput();
        for (let i = 0; i < 8; i += 1) expect((await post(orderApi, 'order', input)).status).toBe(201);
        expect((await post(orderApi, 'order', input)).status).toBe(429);
    });
});

describe('betalen', () => {
    it('hergebruikt een lopende betaling en begint opnieuw na een mislukte', async () => {
        const token = await placeOrder();
        const first = await startPayment(token);
        expect((await startPayment(token)).id).toBe(first.id);
        backend.setPaymentStatus(first.id, 'failed');
        expect(await view(token)).toMatchObject({status: 'open', paymentStatus: 'failed'});
        expect((await startPayment(token)).id).not.toBe(first.id);
    });

    it('gelooft de webhook niet zonder navraag', async () => {
        const token = await placeOrder();
        const {id} = await startPayment(token);
        expect((await webhook(id)).status).toBe(200);
        expect((await webhook('tr_bestaatniet')).status).toBe(200);
        expect((await webhook("tr_1' or 1=1")).status).toBe(200);
        expect((await view(token)).status).toBe('open');
        backend.setPaymentStatus(id, 'paid');
        await webhook(id);
        const {rows} = await backend.sql('select status from proposal_order where access_token = $1', [token]);
        expect(rows[0].status).toBe('paid');
    });

    it('weigert een betaling met een ander bedrag', async () => {
        const token = await placeOrder();
        const {id} = await startPayment(token);
        backend.payments.get(id).amount.value = '0.49';
        backend.setPaymentStatus(id, 'paid');
        expect((await view(token)).status).toBe('open');
    });

    it('telt één keer als webhook en bestelpagina tegelijk komen, zonder geld terug te sturen', async () => {
        const {token, id} = await buy();
        const before = backend.refunds.length;
        backend.timing.writeDelay = 60; // iedereen leest 'open' voordat de eerste schrijft
        await Promise.all([webhook(id), view(token), webhook(id), view(token), webhook(id)]);
        backend.timing.writeDelay = 0;
        expect((await view(token)).status).toBe('paid');
        expect(backend.refunds.length).toBe(before);
    });

    it('stuurt een dubbele betaling terug, en precies één', async () => {
        const token = await placeOrder();
        const first = await startPayment(token);
        // Eerste venster lijkt mislukt, klant betaalt opnieuw, en beide lukken alsnog
        backend.setPaymentStatus(first.id, 'failed');
        await view(token);
        const second = await startPayment(token);
        [first, second].forEach(({id}) => backend.setPaymentStatus(id, 'paid'));
        await Promise.all([webhook(first.id), webhook(second.id)]);
        await Promise.all([webhook(first.id), webhook(second.id)]);
        const returned = backend.refunds.filter(({paymentId}) => [first.id, second.id].includes(paymentId));
        expect(returned).toHaveLength(1);
        expect((await view(token)).status).toBe('paid');
    });
});

describe('herroepen', () => {
    it('geeft geld terug en sluit de download', async () => {
        const {token, id} = await buy();
        await view(token);
        expect((await post(withdrawalApi, 'withdrawal', {token})).status).toBe(400); // eerst bevestigen
        const response = await post(withdrawalApi, 'withdrawal', {token, confirm: true});
        expect(await response.json()).toMatchObject({status: 'withdrawn', canWithdraw: false});
        expect(backend.refunds.filter(({paymentId}) => paymentId === id)).toMatchObject([{amount: {value: '49.00'}}]);
        expect((await download(token)).status).toBe(402);
        expect((await post(withdrawalApi, 'withdrawal', {token, confirm: true})).status).toBe(409);
    });

    it('kan niet meer na downloaden', async () => {
        const {token} = await buy();
        await view(token);
        await download(token);
        const response = await post(withdrawalApi, 'withdrawal', {token, confirm: true});
        expect(response.status).toBe(409);
        expect((await response.json()).error).toContain('gedownload');
    });

    it('kan niet meer na veertien dagen', async () => {
        const {token} = await buy();
        await view(token);
        await backend.sql("update proposal_order set paid_at = now() - interval '15 days' where access_token = $1", [token]);
        expect((await post(withdrawalApi, 'withdrawal', {token, confirm: true})).status).toBe(409);
    });

    it('laat nooit downloaden én geld terug toe, ook niet tegelijk', async () => {
        for (let i = 0; i < 5; i += 1) {
            const {token, id} = await buy();
            await view(token);
            backend.timing.writeDelay = i * 15;
            const [file, refund] = await Promise.all([download(token), post(withdrawalApi, 'withdrawal', {token, confirm: true})]);
            const got = [file.status === 200, refund.status === 200];
            expect(got.filter(Boolean)).toHaveLength(1);
            expect(backend.refunds.some(({paymentId}) => paymentId === id)).toBe(got[1]);
        }
        backend.timing.writeDelay = 0;
    });
});

describe('afscherming', () => {
    it('geeft niets prijs zonder juiste link', async () => {
        for (const token of ['', 'x', 'a'.repeat(43), "' or 1=1 --"]) {
            const query = `order?token=${encodeURIComponent(token)}`;
            expect((await get(orderApi, query)).status).toBe(404);
        }
        expect((await download('a'.repeat(43))).status).toBe(404);
    });

    it('laat bezoekers de tabellen niet lezen of vullen', async () => {
        const visitor = createClient(env.VITE_SUPABASE_URL, 'sb_publishable_test', {auth: {persistSession: false}});
        const read = await visitor.from('proposal_order').select('*');
        expect(read.data).toBeNull();
        expect(read.error.message).toContain('permission denied');
        const write = await visitor.from('proposal_payment').insert({id: 'tr_nep', order_id: crypto.randomUUID(), status: 'paid', amount_cents: 1});
        expect(write.error.message).toContain('permission denied');
    });

    it('toont geen e-mailadres op de bestelpagina', async () => {
        const token = await placeOrder();
        expect(JSON.stringify(await view(token))).not.toContain('@');
    });

    it('start niet met een echte Mollie-sleutel', async () => {
        const key = process.env.MOLLIE_API_KEY;
        process.env.MOLLIE_API_KEY = 'live_abcdefghijklmnopqrstuvwxyz1234';
        const response = await post(orderApi, 'order', createInput());
        process.env.MOLLIE_API_KEY = key;
        expect(response.status).toBe(503);
    });

    it('ruimt alleen oude, onbetaalde bestellingen op, en alleen met de juiste sleutel', async () => {
        const stale = await placeOrder();
        const {token: paid} = await buy();
        await view(paid);
        await backend.sql("update proposal_order set created_at = now() - interval '8 days' where access_token = any($1)", [[stale, paid]]);
        const filesBefore = backend.files.size;
        expect((await get(cleanupApi, 'cleanup')).status).toBe(401);
        expect((await get(cleanupApi, 'cleanup', {authorization: 'Bearer null'})).status).toBe(401);
        const response = await get(cleanupApi, 'cleanup', {authorization: `Bearer ${env.CRON_SECRET}`});
        expect(await response.json()).toEqual({printed: 0, removed: 1});
        expect(backend.files.size).toBe(filesBefore - 1);
        expect((await get(orderApi, `order?token=${stale}`)).status).toBe(404);
        expect((await view(paid)).status).toBe('paid');
    });
});
