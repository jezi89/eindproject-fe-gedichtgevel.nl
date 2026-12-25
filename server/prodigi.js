/**
 * Drukker: Prodigi, API versie 5. De sleutel bepaalt de omgeving: met een
 * `sandbox_`-sleutel wordt er niets gedrukt en niets afgerekend.
 */
export function createProdigi({prodigiKey, prodigiUrl}) {
    const call = async (path, {body, idempotencyKey} = {}) => {
        const response = await fetch(`${prodigiUrl}/v5${path}`, {
            method: body ? 'POST' : 'GET',
            headers: {
                'X-API-Key': prodigiKey,
                ...(body && {'Content-Type': 'application/json'}),
                ...(idempotencyKey && {'Idempotency-Key': idempotencyKey}),
            },
            body: body ? JSON.stringify(body) : undefined,
            signal: AbortSignal.timeout(15000),
        });
        const result = await response.json().catch(() => ({}));
        if (response.ok) return result.data;
        const issues = (result.issues ?? []).map(({field, message}) => `${field}: ${message}`).join('; ');
        throw new Error(`Drukker weigerde (${response.status}): ${result.message ?? ''} ${issues}`.trim());
    };

    return {
        getOrder: (id) => call(`/orders/${encodeURIComponent(id)}`),

        createOrder: ({order, sku, imageUrl}) => {
            const {name, street, postalCode, city, country} = order.proposal.recipient;
            return call('/orders', {
                // Nog een poging geeft dezelfde bestelling terug, nooit een tweede poster
                idempotencyKey: order.id,
                body: {
                    submit: true,
                    merchantReference: String(order.number),
                    shippingMethod: 'standard',
                    recipient: {
                        name,
                        email: order.email,
                        address: {line1: street, townOrCity: city, postalOrZipCode: postalCode, countryCode: country},
                    },
                    items: [{
                        sku,
                        quantity: 1,
                        sizing: 'fillPrintArea',
                        assets: [{printArea: 'default', url: imageUrl}],
                    }],
                },
            });
        },
    };
}
