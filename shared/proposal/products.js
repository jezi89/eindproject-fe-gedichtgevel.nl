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
    poster: {
        name: 'Poster 40 \u00d7 60 cm',
        amountCents: 5900,
        // Op maat gemaakt, dus geen bedenktijd. De klant bevestigt dat bij het bestellen
        withdrawalDays: 0,
        print: {
            sku: 'GLOBAL-FAP-16x24', // mat kunstdrukpapier, 200 grams
            cm: {width: 40, height: 60},
            // 200 dpi. Meer past niet in één canvas op een iPhone (16,7 miljoen pixels)
            pixels: {width: 3200, height: 4800},
        },
    },
};

export const getProduct = (id) => (Object.hasOwn(PRODUCTS, id) ? PRODUCTS[id] : null);

/** Verandert de tekst op /voorwaarden, geef die dan een nieuwe datum. */
export const TERMS_VERSION = '2026-12-25-concept';
