import {supabase} from '@/services/supabase/supabase.js';

const OFFLINE = 'Er is geen verbinding. Controleer je internet en probeer het opnieuw.';

async function call(path, body) {
    let response;
    try {
        response = await fetch(`/api/${path}`, body && {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(body),
        });
    } catch {
        throw new Error(OFFLINE);
    }
    const data = await response.json().catch(() => null);
    if (response.ok && data) return data;
    const error = new Error(data?.error ?? 'Bestellen lukt nu niet. Probeer het over een paar minuten opnieuw.');
    error.status = response.status;
    throw error;
}

export const getOrder = (token) => call(`order?token=${encodeURIComponent(token)}`);
export const startPayment = (token) => call('payment', {token});
export const withdrawOrder = (token) => call('withdrawal', {token, confirm: true});
export const getProposalUrl = (token) => `/api/proposal?token=${encodeURIComponent(token)}`;

/**
 * Legt de bestelling vast, uploadt het beeld en start de betaling.
 * @returns {Promise<string>} adres om naartoe te gaan: de betaalpagina, of de
 * bestelpagina als alleen het betalen niet lukte
 */
export async function placeOrder({product, proposal, email, image}) {
    const {token, upload} = await call('order', {
        product, proposal, email, acceptsTerms: true, acceptsDelivery: true,
    });
    const {error} = await supabase.storage.from('proposals')
        .uploadToSignedUrl(upload.path, upload.token, image, {contentType: 'image/jpeg'});
    if (error) throw new Error('De foto uploaden lukt niet. Controleer je internet en probeer het opnieuw.');
    try {
        return (await startPayment(token)).checkoutUrl;
    } catch {
        return `/bestelling/${token}`;
    }
}
