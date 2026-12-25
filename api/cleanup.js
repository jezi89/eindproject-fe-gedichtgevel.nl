import {timingSafeEqual} from 'node:crypto';
import {ApiError, getConfig} from '../server/config.js';
import {handle, json} from '../server/http.js';
import {createOrderService} from '../server/orders.js';

const isSame = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Dagelijks aangeroepen door Vercel, zie crons in vercel.json. */
export const GET = handle(async (request) => {
    const config = getConfig();
    const expected = `Bearer ${config.cronSecret}`;
    if (!config.cronSecret || !isSame(request.headers.get('authorization') ?? '', expected)) {
        throw new ApiError(401, 'Geen toegang.');
    }
    const service = createOrderService(config);
    return json({printed: await service.retryPrints(), removed: await service.cleanUp()});
});
