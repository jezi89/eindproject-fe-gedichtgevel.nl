import {handle, json, readJson} from '../server/http.js';
import {createOrderService} from '../server/orders.js';

export const POST = handle(async (request) => {
    const {token} = await readJson(request);
    return json(await createOrderService().startPayment(token, new URL(request.url).origin));
});
