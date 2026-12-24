import {ApiError} from './config.js';

const MAX_BODY = 64 * 1024;

export const json = (data, status = 200) => Response.json(data, {
    status,
    headers: {'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex'},
});

export async function readJson(request) {
    const text = await request.text();
    if (text.length > MAX_BODY) throw new ApiError(413, 'Het voorstel is te groot.');
    try {
        return JSON.parse(text);
    } catch {
        throw new ApiError(400, 'De aanvraag is niet leesbaar.');
    }
}

/** Vangt fouten op: een ApiError mag de klant lezen, de rest alleen het logboek. */
export const handle = (action) => async (request) => {
    try {
        return await action(request);
    } catch (error) {
        if (error instanceof ApiError) return json({error: error.message}, error.status);
        console.error('Fout in betaalfunctie:', error);
        return json({error: 'Er ging iets mis bij ons. Probeer het over een paar minuten opnieuw.'}, 500);
    }
};
