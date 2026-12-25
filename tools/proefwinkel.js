/**
 * Proefwinkel: speelt Supabase, Mollie en de drukker (Prodigi) na op je eigen computer, zodat je de
 * hele bestelroute kunt testen zonder sleutels en zonder echte database.
 * De tabellen zijn echt Postgres (PGlite) met server/schema.sql erin.
 *
 * Kent alleen de verzoeken die server/orders.js doet. Niets hiervan gaat mee
 * naar de site.
 */
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {PGlite} from '@electric-sql/pglite';

const SUPABASE_BASICS = `
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
`;

const OPERATORS = {eq: '=', lt: '<', gte: '>='};
const RESERVED = new Set(['select', 'order', 'limit', 'columns']);

const quote = (name) => {
    if (!/^[a-z_]+$/.test(name)) throw new Error(`Onverwachte naam: ${name}`);
    return `"${name}"`;
};

/** Vertaalt de filters van supabase-js naar SQL. */
function toWhere(params, values) {
    const parts = [...params].filter(([key]) => !RESERVED.has(key)).map(([key, filter]) => {
        const [operator, value] = [filter.slice(0, filter.indexOf('.')), filter.slice(filter.indexOf('.') + 1)];
        if (operator === 'is' && value === 'null') return `${quote(key)} is null`;
        if (operator === 'in') {
            values.push(value.slice(1, -1).split(',').map((item) => item.replace(/^"|"$/g, '')));
            return `${quote(key)}::text = any($${values.length})`;
        }
        if (!OPERATORS[operator]) throw new Error(`Onbekend filter: ${filter}`);
        values.push(value);
        return `${quote(key)} ${OPERATORS[operator]} $${values.length}`;
    });
    return parts.length ? ` where ${parts.join(' and ')}` : '';
}

const toColumns = (params) => {
    const select = params.get('select') ?? '*';
    return select === '*' ? '*' : select.split(',').map(quote).join(', ');
};

const encode = (value) => (value !== null && typeof value === 'object' ? JSON.stringify(value) : value);

export async function createBackend({siteUrl} = {}) {
    const db = await PGlite.create();
    await db.exec(SUPABASE_BASICS);
    await db.exec(await readFile(new URL('../server/schema.sql', import.meta.url), 'utf8'));

    const secretKey = `sb_secret_${randomBytes(12).toString('hex')}`;
    const mollieKey = `test_${randomBytes(15).toString('hex')}`;
    const prodigiKey = `sandbox_${randomBytes(15).toString('hex')}`;
    const files = new Map();
    const downloads = new Map();
    const prints = new Map();
    const printer = {isDown: false};
    const uploads = new Map();
    const payments = new Map();
    const refunds = [];
    const timing = {writeDelay: 0}; // in ms, om gelijktijdige verzoeken te laten botsen
    let baseUrl = '';

    /** Elk verzoek draait met de rol die bij de sleutel hoort, net als bij Supabase. */
    const query = (role, sql, values = []) => db.transaction(async (tx) => {
        await tx.exec(`set local role ${role}`);
        return tx.query(sql, values);
    });

    async function rest(request, url, body) {
        const role = request.headers.apikey === secretKey ? 'service_role' : 'anon';
        const table = quote(url.pathname.split('/').pop());
        const params = url.searchParams;
        const values = [];
        let rows;

        if (request.method === 'HEAD') {
            const result = await query(role, `select count(*)::int as n from ${table}${toWhere(params, values)}`, values);
            return {status: 200, headers: {'Content-Range': `*/${result.rows[0].n}`}};
        }
        if (request.method === 'GET') {
            const where = toWhere(params, values);
            const order = params.get('order')?.split('.');
            const sort = order ? ` order by ${quote(order[0])} ${order[1] === 'desc' ? 'desc' : 'asc'}` : '';
            const limit = params.has('limit') ? ` limit ${Number(params.get('limit'))}` : '';
            ({rows} = await query(role, `select ${toColumns(params)} from ${table}${where}${sort}${limit}`, values));
        } else if (request.method === 'POST') {
            const data = JSON.parse(body);
            const keys = Object.keys(data);
            const marks = keys.map((_, i) => `$${i + 1}`).join(', ');
            ({rows} = await query(role, `insert into ${table} (${keys.map(quote).join(', ')}) values (${marks}) returning *`,
                Object.values(data).map(encode)));
        } else if (request.method === 'PATCH') {
            await new Promise((resolve) => { setTimeout(resolve, timing.writeDelay); });
            const data = JSON.parse(body);
            const set = Object.entries(data).map(([key, value]) => `${quote(key)} = $${values.push(encode(value))}`).join(', ');
            ({rows} = await query(role, `update ${table} set ${set}${toWhere(params, values)} returning *`, values));
        } else {
            ({rows} = await query(role, `delete from ${table}${toWhere(params, values)} returning *`, values));
        }

        if (request.headers.accept?.includes('vnd.pgrst.object')) {
            return rows.length === 1
                ? {status: 200, json: rows[0]}
                : {status: 406, json: {code: 'PGRST116', message: 'Geen enkele rij', details: `The result contains ${rows.length} rows`}};
        }
        return {status: 200, json: rows};
    }

    function storage(request, url, body) {
        const path = decodeURIComponent(url.pathname.replace('/storage/v1/object/', ''));
        const isServer = request.headers.apikey === secretKey;
        if (path.startsWith('upload/sign/')) {
            const target = path.slice('upload/sign/'.length);
            if (request.method === 'POST') {
                if (!isServer) return {status: 403, json: {message: 'Geen toegang'}};
                const token = randomBytes(16).toString('hex');
                uploads.set(token, target);
                return {status: 200, json: {url: `/object/upload/sign/${target}?token=${token}`}};
            }
            if (uploads.get(url.searchParams.get('token')) !== target) return {status: 400, json: {message: 'Ongeldige link'}};
            // De browser stuurt een formulier; het bestand is het JPEG-deel daarin
            const start = body.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
            const end = body.lastIndexOf(Buffer.from([0xff, 0xd9]));
            if (start < 0 || end < start) return {status: 400, json: {message: 'mime type not supported'}};
            files.set(target, body.subarray(start, end + 2));
            return {status: 200, json: {Key: target}};
        }
        if (path.startsWith('sign/')) {
            const target = path.slice('sign/'.length);
            if (request.method === 'POST') {
                if (!isServer) return {status: 403, json: {message: 'Geen toegang'}};
                if (!files.has(target)) return {status: 404, json: {message: 'Object not found'}};
                const token = randomBytes(16).toString('hex');
                downloads.set(token, target);
                return {status: 200, json: {signedURL: `/object/sign/${target}?token=${token}`}};
            }
            if (downloads.get(url.searchParams.get('token')) !== target) return {status: 400, json: {message: 'Ongeldige link'}};
            return {status: 200, body: files.get(target), headers: {'Content-Type': 'image/jpeg'}};
        }
        if (!isServer) return {status: 403, json: {message: 'Geen toegang'}};
        if (request.method === 'DELETE') {
            JSON.parse(body).prefixes.forEach((name) => files.delete(`${path}/${name}`));
            return {status: 200, json: []};
        }
        const file = files.get(path);
        return file ? {status: 200, body: file, headers: {'Content-Type': 'image/jpeg'}} : {status: 404, json: {message: 'Niet gevonden'}};
    }

    const publicPayment = (payment) => ({
        ...payment,
        _links: payment.status === 'open' ? {checkout: {href: `${baseUrl}/afrekenen/${payment.id}`}} : {},
    });

    function setPaymentStatus(id, status) {
        const payment = payments.get(id);
        payment.status = status;
        if (status === 'paid') payment.paidAt = new Date().toISOString();
        return payment;
    }

    function mollie(request, url, body) {
        if (request.headers.authorization !== `Bearer ${mollieKey}`) return {status: 401, json: {title: 'Unauthorized Request'}};
        const [, , , id, action] = url.pathname.split('/');
        if (action === 'refunds') {
            const key = request.headers['idempotency-key'];
            const known = refunds.find((refund) => refund.key === key);
            if (known) return {status: 201, json: known};
            if (payments.get(id)?.status !== 'paid') return {status: 422, json: {title: 'Unprocessable Entity', detail: 'Not paid'}};
            const refund = {id: `re_${randomBytes(5).toString('hex')}`, key, paymentId: id, ...JSON.parse(body)};
            refunds.push(refund);
            return {status: 201, json: refund};
        }
        if (request.method === 'POST') {
            const payment = {id: `tr_${randomBytes(5).toString('hex')}`, status: 'open', ...JSON.parse(body)};
            payments.set(payment.id, payment);
            return {status: 201, json: publicPayment(payment)};
        }
        const payment = payments.get(id);
        return payment ? {status: 200, json: publicPayment(payment)} : {status: 404, json: {title: 'Not Found'}};
    }

    /** Volgt developers.prodigi.com, API versie 5: dezelfde verplichte velden en foutvorm. */
    async function prodigi(request, url, body) {
        if (request.headers['x-api-key'] !== prodigiKey) return {status: 401, json: {type: 'unauthorized', message: 'Invalid API key'}};
        if (printer.isDown) return {status: 503, json: {type: 'service_unavailable', message: 'Try again later'}};
        const id = url.pathname.split('/')[3];
        if (request.method === 'GET') {
            const print = prints.get(id);
            return print ? {status: 200, json: {data: print}} : {status: 404, json: {type: 'not_found', message: 'Order not found'}};
        }
        const key = request.headers['idempotency-key'];
        const known = [...prints.values()].find((print) => print.key === key);
        if (known) return {status: 202, json: {data: known}};

        const order = JSON.parse(body);
        const {recipient, items = []} = order;
        const required = {
            'recipient.name': recipient?.name,
            'recipient.address.line1': recipient?.address?.line1,
            'recipient.address.townOrCity': recipient?.address?.townOrCity,
            'recipient.address.postalOrZipCode': recipient?.address?.postalOrZipCode,
            'recipient.address.countryCode': recipient?.address?.countryCode,
            'items[0].sku': items[0]?.sku,
            'items[0].assets[0].url': items[0]?.assets?.[0]?.url,
        };
        const issues = Object.entries(required).filter(([, value]) => !value).map(([field]) => ({field, message: 'Required'}));
        if (issues.length) return {status: 400, json: {type: 'validation_error', message: 'Validation failed', issues}};

        const image = await fetch(items[0].assets[0].url);
        const print = {
            id: `ord_${randomBytes(6).toString('hex')}`, key, status: 'pending_submission', ...order,
            imageBytes: image.ok ? (await image.arrayBuffer()).byteLength : 0,
        };
        prints.set(print.id, print);
        return {status: 202, json: {data: print}};
    }

    function checkout(url) {
        const [, , id, choice] = url.pathname.split('/');
        const payment = payments.get(id);
        if (!payment) return {status: 404, body: 'Onbekende betaling'};
        if (choice) {
            if (payment.status === 'open') setPaymentStatus(id, choice);
            return {status: 303, headers: {Location: payment.redirectUrl}};
        }
        const option = (value, label) => `<p><a href="/afrekenen/${id}/${value}">${label}</a></p>`;
        return {
            status: 200,
            headers: {'Content-Type': 'text/html; charset=utf-8'},
            body: `<!doctype html><html lang="nl"><meta name="viewport" content="width=device-width"><title>Proefbetaling</title>
                <body style="font:18px/1.6 system-ui;max-width:26rem;margin:3rem auto;padding:0 1rem">
                <h1>Proefbetaling</h1><p>Dit is geen echte bank en geen echt geld.</p>
                <p>${payment.description}: € ${payment.amount.value}</p>
                ${option('paid', 'Betaling gelukt')}${option('failed', 'Betaling mislukt')}${option('canceled', 'Betaling afgebroken')}`,
        };
    }

    const server = createServer(async (request, response) => {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        const body = Buffer.concat(chunks);
        const url = new URL(request.url, 'http://proefwinkel');
        const cors = {
            'Access-Control-Allow-Origin': siteUrl ?? '*',
            'Access-Control-Allow-Headers': '*, authorization, apikey, x-client-info, x-upsert, content-type, cache-control',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
        };
        let result;
        try {
            if (request.method === 'OPTIONS') result = {status: 204};
            else if (url.pathname.startsWith('/rest/v1/')) result = await rest(request, url, body.toString());
            else if (url.pathname.startsWith('/storage/v1/')) result = storage(request, url, body);
            else if (url.pathname.startsWith('/v2/')) result = mollie(request, url, body.toString());
            else if (url.pathname.startsWith('/v5/orders')) result = await prodigi(request, url, body.toString());
            else if (url.pathname.startsWith('/afrekenen/')) result = checkout(url);
            else result = {status: 404, json: {message: 'Niet gevonden'}};
        } catch (error) {
            result = {status: error.code === '42501' ? 401 : 400, json: {code: error.code, message: error.message}};
        }
        response.writeHead(result.status, {
            ...cors, ...(result.json && {'Content-Type': 'application/json'}), ...result.headers,
        });
        response.end(result.json ? JSON.stringify(result.json) : result.body);
    });

    return {
        payments, refunds, files, prints, printer, timing, setPaymentStatus,
        sql: (text, values) => db.query(text, values),
        async start(port = 0) {
            await new Promise((resolve) => { server.listen(port, '127.0.0.1', resolve); });
            baseUrl = `http://localhost:${server.address().port}`;
            return {
                VITE_SUPABASE_URL: baseUrl, SUPABASE_SECRET_KEY: secretKey,
                MOLLIE_API_KEY: mollieKey, MOLLIE_API_URL: baseUrl,
                PRODIGI_API_KEY: prodigiKey, PRODIGI_API_URL: baseUrl,
            };
        },
        async stop() {
            server.closeAllConnections();
            await new Promise((resolve) => { server.close(resolve); });
            await db.close();
        },
    };
}
