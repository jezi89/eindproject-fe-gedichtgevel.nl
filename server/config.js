/**
 * Instellingen van de betaalfuncties. Zonder volledige instellingen staat
 * bestellen uit; de rest van de site werkt dan gewoon.
 */
export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export function getConfig(env = process.env) {
    const {
        VITE_SUPABASE_URL: supabaseUrl,
        SUPABASE_SECRET_KEY: supabaseKey,
        MOLLIE_API_KEY: mollieKey,
        PRODIGI_API_KEY: prodigiKey,
    } = env;
    if (!supabaseUrl || !supabaseKey || !mollieKey) {
        throw new ApiError(503, 'Bestellen staat nog uit. Het gratis voorbeeld kun je wel downloaden.');
    }
    // Bewust hard: deze versie kan geen echt geld aannemen. Haal dit pas weg als
    // de punten in server/README.md onder "Voor je live gaat" zijn geregeld.
    if (!mollieKey.startsWith('test_')) {
        throw new ApiError(503, 'Bestellen staat uit: deze versie werkt alleen met een testsleutel van Mollie.');
    }
    // Zelfde slot voor de drukker: een echte sleutel drukt echte posters
    if (prodigiKey && !prodigiKey.startsWith('sandbox_')) {
        throw new ApiError(503, 'Bestellen staat uit: deze versie werkt alleen met een testsleutel van de drukker.');
    }
    return {
        supabaseUrl,
        supabaseKey,
        mollieKey,
        mollieUrl: env.MOLLIE_API_URL || 'https://api.mollie.com',
        prodigiKey: prodigiKey || null,
        prodigiUrl: env.PRODIGI_API_URL || 'https://api.prodigi.com',
        isTest: true,
        // Een preview zit achter de Vercel-login, daar kan Mollie niet bij. De
        // bestelpagina vraagt de status dan zelf op.
        hasPublicWebhook: env.VERCEL_ENV === 'production',
        mail: env.RESEND_API_KEY && env.MAIL_FROM ? {key: env.RESEND_API_KEY, from: env.MAIL_FROM} : null,
        cronSecret: env.CRON_SECRET || null,
    };
}
