/**
 * Controleert een voorstel. De browser gebruikt dit om te laten zien wat er nog
 * mist, de server om niets op te slaan of te drukken wat er niet hoort.
 */
import {RIGHTS} from './format.js';

export const LIMITS = {
    lines: 60,
    lineLength: 120,
    title: 120,
    author: 80,
    name: 80,
    organisation: 120,
    address: 160,
    motivation: 900,
    maxCm: 5000,
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HEX = /^#[0-9a-f]{6}$/i;
// Stuurtekens en onzichtbare richtingstekens horen niet in een document
const UNWANTED = /[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
// Wat het lettertype van het pdf kent: Latijns en Cyrillisch schrift. Gelijk aan
// de tekens in shared/fonts; al het andere zou als leeg blokje op papier komen.
const UNPRINTABLE = /[^\n\u0020-\u007e\u00a0-\u00ac\u00ae-\u017f\u0218-\u021b\u0400-\u045f\u0490\u0491\u1e80-\u1e85\u1e9e\u1ea0-\u1ef9\u2013\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2032\u2033\u20ac]/u;
const UNPRINTABLE_ALL = new RegExp(UNPRINTABLE.source, 'gu');

const clean = (value, max, {multiline = false} = {}) => {
    if (typeof value !== 'string') return '';
    const text = value.replace(/\r\n?/g, '\n').replace(UNWANTED, '').normalize('NFC');
    return (multiline ? text.replace(/\n{3,}/g, '\n\n') : text.replace(/\s+/g, ' ')).trim().slice(0, max);
};

/** Voor adres, naam en toelichting: een emoji valt weg in plaats van de bestelling te blokkeren. */
const printable = (value, max, options) => clean(
    typeof value === 'string' ? value.normalize('NFC').replace(/[\t\r]/g, ' ').replace(UNPRINTABLE_ALL, '') : value, max, options
);

const number = (value, min, max) => (
    typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null
);

const point = (value) => {
    // Een hoek mag net buiten de foto vallen
    const x = number(value?.x, -2, 3);
    const y = number(value?.y, -2, 3);
    return x === null || y === null ? null : {x, y};
};

function cleanMeasurements(value) {
    const width = number(value?.width, 1, LIMITS.maxCm);
    const height = number(value?.height, 1, LIMITS.maxCm);
    const outline = Array.isArray(value?.outline) && value.outline.length === 4 ? value.outline.map(point) : [null];
    const from = point(value?.reference?.from);
    const to = point(value?.reference?.to);
    const cm = number(value?.reference?.cm, 1, LIMITS.maxCm);
    const lines = Array.isArray(value?.lines) && value.lines.length <= LIMITS.lines + 2
        ? value.lines.map((line) => ({
            role: ['title', 'author', 'line'].includes(line?.role) ? line.role : 'line',
            text: clean(line?.text, LIMITS.lineLength),
            left: number(line?.left, 0, LIMITS.maxCm),
            width: number(line?.width, 0, LIMITS.maxCm),
            capHeight: number(line?.capHeight, 0, LIMITS.maxCm),
            baseline: number(line?.baseline, 0, LIMITS.maxCm),
        }))
        : [];
    const isComplete = width && height && cm && from && to && !outline.includes(null) && lines.length
        && lines.every((line) => [line.left, line.width, line.capHeight, line.baseline].every((n) => n !== null));
    return isComplete ? {width, height, outline, reference: {from, to, cm}, lines} : null;
}

const EMOJI = /\p{Extended_Pictographic}/u;

function cleanPoem(value) {
    return {
        title: clean(value?.title, LIMITS.title),
        author: clean(value?.author, LIMITS.author),
        lines: (Array.isArray(value?.lines) ? value.lines : [])
            .slice(0, LIMITS.lines + 1)
            .map((line) => clean(line, LIMITS.lineLength + 1)),
        rights: Object.hasOwn(RIGHTS, value?.rights) ? value.rights : null,
    };
}

function checkPoem({author, lines, rights}) {
    const errors = {};
    if (!lines.some(Boolean)) errors.poem = 'Kies een gedicht of schrijf er zelf een.';
    else if (lines.length > LIMITS.lines) errors.poem = `Een gedicht kan hooguit ${LIMITS.lines} regels hebben.`;
    else if (lines.some((line) => line.length > LIMITS.lineLength)) {
        errors.poem = `Een regel kan hooguit ${LIMITS.lineLength} tekens hebben.`;
    }
    if (!author) errors.author = 'Vul in wie het gedicht schreef.';
    if (!rights) errors.rights = 'Geef aan waarom je dit gedicht mag gebruiken.';
    return errors;
}

/**
 * @returns {{proposal: object, errors: Record<string, string>}} opgeschoonde
 * gegevens, en per ontbrekend onderdeel een melding voor de gebruiker
 */
export function validateProposal(input) {
    const proposal = {
        poem: cleanPoem(input?.poem),
        style: {
            font: clean(input?.style?.font, 60),
            colorName: clean(input?.style?.colorName, 40),
            color: HEX.test(input?.style?.color) ? input.style.color.toLowerCase() : null,
            paint: clean(input?.style?.paint, 40),
        },
        measurements: cleanMeasurements(input?.measurements),
        place: printable(input?.place, LIMITS.address),
        motivation: printable(input?.motivation, LIMITS.motivation, {multiline: true}),
        applicant: {
            name: printable(input?.applicant?.name, LIMITS.name),
            organisation: printable(input?.applicant?.organisation, LIMITS.organisation),
        },
    };

    const {title, author, lines} = proposal.poem;
    const errors = checkPoem(proposal.poem);
    if (!errors.poem && [title, author, ...lines].some((text) => UNPRINTABLE.test(text))) {
        errors.poem = 'In het gedicht staan tekens die het pdf niet kan drukken, zoals emoji of een ander schrift.';
    }
    if (!proposal.style.color || !proposal.style.font) errors.style = 'Kies een lettertype en een kleur.';
    if (!proposal.measurements) errors.measurements = 'Meet eerst één afstand op de muur.';
    if (!proposal.place) errors.place = 'Vul het adres van de muur in.';
    if (!proposal.applicant.name) errors.name = 'Vul je naam in.';
    return {proposal, errors};
}

export const COUNTRIES = {
    NL: {name: 'Nederland', postalCode: /^[1-9]\d{3} [A-Z]{2}$/, example: '2282 BR'},
    BE: {name: 'Belgi\u00eb', postalCode: /^[1-9]\d{3}$/, example: '1000'},
};

function cleanPostalCode(value, country) {
    const code = clean(value, 12).toUpperCase().replace(/\s/g, '');
    return country === 'NL' ? code.replace(/^(\d{4})(\D+)$/, '$1 $2') : code;
}

/** Een poster is een gedicht, een uitvoering en een adres. Lengtes zijn die van de drukker. */
export function validatePoster(input) {
    const country = Object.hasOwn(COUNTRIES, input?.recipient?.country) ? input.recipient.country : 'NL';
    const poster = {
        poem: cleanPoem(input?.poem),
        letters: clean(input?.letters, 40),
        recipient: {
            name: clean(input?.recipient?.name, 100),
            street: clean(input?.recipient?.street, 100),
            postalCode: cleanPostalCode(input?.recipient?.postalCode, country),
            city: clean(input?.recipient?.city, 50),
            country,
        },
    };
    const {name, street, postalCode, city} = poster.recipient;
    const errors = checkPoem(poster.poem);
    if (!errors.poem && [poster.poem.title, poster.poem.author, ...poster.poem.lines].some((text) => EMOJI.test(text))) {
        errors.poem = 'In het gedicht staan emoji. Die kunnen we niet drukken.';
    }
    if (!name) errors.name = 'Vul je naam in.';
    if (!/\d/.test(street) || street.length < 3) errors.street = 'Vul je straat en huisnummer in.';
    if (!COUNTRIES[country].postalCode.test(postalCode)) {
        errors.postalCode = `Vul een geldige postcode in, zoals ${COUNTRIES[country].example}.`;
    }
    if (!city) errors.city = 'Vul je woonplaats in.';
    return {poster, errors};
}

export function cleanEmail(value) {
    const email = clean(value, 254).toLowerCase();
    return EMAIL.test(email) ? email : null;
}
