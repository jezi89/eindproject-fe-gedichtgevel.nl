import {ApiError} from './config.js';

const toValue = (cents) => (cents / 100).toFixed(2);

export function createMollie({mollieKey, mollieUrl}) {
    const call = async (path, {body, idempotencyKey} = {}) => {
        const response = await fetch(`${mollieUrl}/v2${path}`, {
            method: body ? 'POST' : 'GET',
            headers: {
                Authorization: `Bearer ${mollieKey}`,
                ...(body && {'Content-Type': 'application/json'}),
                ...(idempotencyKey && {'Idempotency-Key': idempotencyKey}),
            },
            body: body ? JSON.stringify(body) : undefined,
            signal: AbortSignal.timeout(10000),
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok) return data;
        if (response.status === 404) return null;
        console.error('Mollie weigerde:', response.status, data.title, data.detail);
        throw new ApiError(502, 'De betaling kan nu niet starten. Probeer het over een paar minuten opnieuw.');
    };

    return {
        getPayment: (id) => call(`/payments/${encodeURIComponent(id)}`),

        createPayment: ({order, description, redirectUrl, webhookUrl}) => call('/payments', {
            body: {
                amount: {currency: order.currency, value: toValue(order.amount_cents)},
                description,
                redirectUrl,
                ...(webhookUrl && {webhookUrl}),
                locale: 'nl_NL',
                metadata: {order_id: order.id},
            },
        }),

        refundPayment: ({payment, description}) => call(`/payments/${encodeURIComponent(payment.id)}/refunds`, {
            body: {amount: {currency: 'EUR', value: toValue(payment.amount_cents)}, description},
            // Twee keer klikken geeft zo nooit twee keer geld terug
            idempotencyKey: `refund-${payment.id}`,
        }),
    };
}

export const toCents = (amount) => (amount?.currency === 'EUR' ? Math.round(Number(amount.value) * 100) : NaN);
