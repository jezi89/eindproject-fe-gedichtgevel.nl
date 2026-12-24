/**
 * Wat er te koop is. De server rekent altijd met deze bedragen; wat de browser
 * stuurt, telt niet. Bedragen in centen, inclusief btw.
 */
export const PRODUCTS = {
    muurvoorstel: {
        name: 'Muurvoorstel',
        amountCents: 4900,
        withdrawalDays: 14,
    },
};

export const getProduct = (id) => (Object.hasOwn(PRODUCTS, id) ? PRODUCTS[id] : null);

/** Verandert de tekst op /voorwaarden, geef die dan een nieuwe datum. */
export const TERMS_VERSION = '2026-12-24-concept';
