import {ApiError} from '../server/config.js';
import {handle, json, readJson} from '../server/http.js';
import {createOrderService} from '../server/orders.js';

export const POST = handle(async (request) => {
    const {token, confirm} = await readJson(request);
    if (confirm !== true) throw new ApiError(400, 'Bevestig de herroeping eerst.');
    const service = createOrderService();
    await service.withdraw(token);
    return json(await service.getView(token, new URL(request.url).origin));
});
