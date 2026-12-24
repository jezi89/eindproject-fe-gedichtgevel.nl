import {handle, json, readJson} from '../server/http.js';
import {createOrderService} from '../server/orders.js';

export const POST = handle(async (request) => json(await createOrderService().create(await readJson(request)), 201));

export const GET = handle(async (request) => {
    const {origin, searchParams} = new URL(request.url);
    return json(await createOrderService().getView(searchParams.get('token'), origin));
});
