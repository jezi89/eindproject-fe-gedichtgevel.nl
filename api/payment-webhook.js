import {handle} from '../server/http.js';
import {createOrderService} from '../server/orders.js';

const PAYMENT_ID = /^tr_[A-Za-z0-9]{1,40}$/;

// Mollie stuurt alleen een id. We geloven niets en vragen de status zelf op.
// Onbekende id's krijgen ook 200, zodat niemand kan raden welke bestaan.
export const POST = handle(async (request) => {
    const id = new URLSearchParams((await request.text()).slice(0, 500)).get('id') ?? '';
    if (PAYMENT_ID.test(id)) await createOrderService().handleWebhook(id, new URL(request.url).origin);
    return new Response(null, {status: 200});
});
