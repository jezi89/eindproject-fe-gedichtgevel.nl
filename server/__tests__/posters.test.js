import {readFile} from 'node:fs/promises';
import {afterAll, afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {createClient} from '@supabase/supabase-js';
import * as cleanupApi from '../../api/cleanup.js';
import * as orderApi from '../../api/order.js';
import * as paymentApi from '../../api/payment.js';
import * as proposalApi from '../../api/proposal.js';
import * as webhookApi from '../../api/payment-webhook.js';
import * as withdrawalApi from '../../api/withdrawal.js';
import {createPoster} from '../../shared/__tests__/fixtures.js';
import {createBackend} from '../../tools/proefwinkel.js';

const SITE = 'http://localhost:4173';
let backend;
let env;
let poster;
let wall;

const post = (api, path, body) => api.POST(new Request(`${SITE}/api/${path}`, {method: 'POST', body: JSON.stringify(body)}));
const get = (api, path, headers) => api.GET(new Request(`${SITE}/api/${path}`, {headers}));
const webhook = (id) => webhookApi.POST(new Request(`${SITE}/api/payment-webhook`, {method: 'POST', body: new URLSearchParams({id})}));
const view = async (token) => (await get(orderApi, `order?token=${token}`)).json();
const cleanUp = async () => (await get(cleanupApi, 'cleanup', {authorization: `Bearer ${env.CRON_SECRET}`})).json();

let buyer = 0;
const createInput = (changes = {}) => {
    buyer += 1;
    return {
        product: 'poster', email: `koper${buyer}@voorbeeld.nl`, acceptsTerms: true, acceptsDelivery: true,
        proposal: createPoster(), ...changes,
    };
};

async function placeOrder(image = poster) {
    const {token, upload} = await (await post(orderApi, 'order', createInput())).json();
    const browser = createClient(env.VITE_SUPABASE_URL, 'sb_publishable_test', {auth: {persistSession: false}});
    await browser.storage.from('proposals').uploadToSignedUrl(upload.path, upload.token, new Blob([image], {type: 'image/jpeg'}));
    return token;
}

async function pay(token) {
    const response = await post(paymentApi, 'payment', {token});
    const {checkoutUrl, error} = await response.json();
    const id = checkoutUrl?.split('/').pop();
    if (id) backend.setPaymentStatus(id, 'paid');
    return {id, status: response.status, error};
}

const getPrints = (number) => [...backend.prints.values()].filter((print) => print.merchantReference === String(number));

beforeAll(async () => {
    [poster, wall] = await Promise.all(['poster', 'muur'].map((name) => readFile(new URL(`./${name}.jpg`, import.meta.url))));
    backend = await createBackend();
    env = {...await backend.start(), CRON_SECRET: 'geheim-voor-de-test'};
    Object.assign(process.env, env);
}, 30000);

afterEach(() => {
    backend.printer.isDown = false;
    vi.restoreAllMocks();
});
afterAll(() => backend.stop());

describe('poster bestellen', () => {
    it('gaat na betaling met bestand en adres naar de drukker', async () => {
        const token = await placeOrder();
        expect(await view(token)).toMatchObject({kind: 'print', status: 'open', amountCents: 5900, printStatus: null});
        expect(backend.prints.size).toBe(0);

        await pay(token);
        const order = await view(token);
        expect(order).toMatchObject({status: 'paid', printStatus: 'pending_submission', canWithdraw: false});
        expect(getPrints(order.number)).toMatchObject([{
            submit: true,
            recipient: {
                name: 'Noor de Vries',
                address: {line1: 'Voorbeeldstraat 12', townOrCity: 'Rijswijk', postalOrZipCode: '2282 BR', countryCode: 'NL'},
            },
            items: [{sku: 'GLOBAL-FAP-16x24', quantity: 1, sizing: 'fillPrintArea'}],
            imageBytes: poster.length, // de drukker kon het bestand echt ophalen
        }]);
    });

    it('bestelt nooit een tweede poster als alles tegelijk komt', async () => {
        const token = await placeOrder();
        const {id} = await pay(token);
        backend.timing.writeDelay = 60;
        await Promise.all([webhook(id), view(token), webhook(id), view(token)]);
        backend.timing.writeDelay = 0;
        const order = await view(token);
        expect(getPrints(order.number)).toHaveLength(1);
    });

    it('probeert het opnieuw als de drukker eruit ligt', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        backend.printer.isDown = true;
        const token = await placeOrder();
        await pay(token);
        const order = await view(token);
        expect(order).toMatchObject({status: 'paid', printStatus: null});
        expect(log.mock.calls.flat().join(' ')).toContain('Poster niet bij de drukker');

        backend.printer.isDown = false;
        expect((await cleanUp()).printed).toBe(1);
        expect(getPrints(order.number)).toHaveLength(1);
        expect((await view(token)).printStatus).toBe('pending_submission');
        expect((await cleanUp()).printed).toBe(0);
    });

    it('toont hoe ver de drukker is', async () => {
        const token = await placeOrder();
        await pay(token);
        const {number} = await view(token);
        getPrints(number)[0].status = 'in_production';
        expect((await view(token)).printStatus).toBe('in_production');
        vi.spyOn(console, 'error').mockImplementation(() => {});
        backend.printer.isDown = true;
        expect((await view(token)).printStatus).toBe('in_production');
    });

    it('laat niemand betalen voor een bestand dat te klein is om te drukken', async () => {
        const {status, error} = await pay(await placeOrder(wall));
        expect(status).toBe(409);
        expect(error).toBeTruthy();
    });

    it('is niet te herroepen en niet als pdf op te halen', async () => {
        const token = await placeOrder();
        await pay(token);
        await view(token);
        const response = await post(withdrawalApi, 'withdrawal', {token, confirm: true});
        expect(response.status).toBe(409);
        expect((await response.json()).error).toContain('speciaal voor jou');
        expect((await get(proposalApi, `proposal?token=${token}`)).status).toBe(404);
    });

    it.each([
        ['geen huisnummer', {street: 'Voorbeeldstraat'}, 'huisnummer'],
        ['geen postcode', {postalCode: '228'}, 'postcode'],
        ['Belgische postcode in Nederland', {postalCode: '1000'}, 'postcode'],
        ['geen woonplaats', {city: ' '}, 'woonplaats'],
        ['geen naam', {name: ''}, 'naam'],
    ])('weigert: %s', async (_, recipient, word) => {
        const proposal = createPoster({recipient: {...createPoster().recipient, ...recipient}});
        const response = await post(orderApi, 'order', createInput({proposal}));
        expect(response.status).toBe(400);
        expect((await response.json()).error).toContain(word);
    });
});

it('weigert emoji in het gedicht', async () => {
    const {poem} = createPoster();
    const proposal = createPoster({poem: {...poem, lines: ['Ik hou van jou 😀']}});
    const response = await post(orderApi, 'order', createInput({proposal}));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain('emoji');
});

describe('slot op de drukker', () => {
    const withKey = async (key, run) => {
        const before = process.env.PRODIGI_API_KEY;
        if (key) process.env.PRODIGI_API_KEY = key;
        else delete process.env.PRODIGI_API_KEY;
        try {
            return await run();
        } finally {
            process.env.PRODIGI_API_KEY = before;
        }
    };

    it('weigert een echte sleutel', async () => {
        const response = await withKey('live_abcdefghijklmnop', () => post(orderApi, 'order', createInput()));
        expect(response.status).toBe(503);
    });

    it('zet alleen posters uit als er geen sleutel is', async () => {
        const response = await withKey(null, () => post(orderApi, 'order', createInput()));
        expect(response.status).toBe(503);
        expect((await response.json()).error).toContain('Posters');
    });
});
