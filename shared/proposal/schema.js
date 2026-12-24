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

/**
 * @returns {{proposal: object, errors: Record<string, string>}} opgeschoonde
 * gegevens, en per ontbrekend onderdeel een melding voor de gebruiker
 */
export function validateProposal(input) {
    const lines = (Array.isArray(input?.poem?.lines) ? input.poem.lines : [])
        .slice(0, LIMITS.lines + 1)
        .map((line) => clean(line, LIMITS.lineLength + 1));
    const proposal = {
        poem: {
            title: clean(input?.poem?.title, LIMITS.title),
            author: clean(input?.poem?.author, LIMITS.author),
            lines,
            rights: Object.hasOwn(RIGHTS, input?.poem?.rights) ? input.poem.rights : null,
        },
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

    const errors = {};
    if (!lines.some(Boolean)) errors.poem = 'Kies een gedicht of schrijf er zelf een.';
    else if (lines.length > LIMITS.lines) errors.poem = `Een gedicht kan hooguit ${LIMITS.lines} regels hebben.`;
    else if (lines.some((line) => line.length > LIMITS.lineLength)) {
        errors.poem = `Een regel kan hooguit ${LIMITS.lineLength} tekens hebben.`;
    } else if ([proposal.poem.title, proposal.poem.author, ...lines].some((text) => UNPRINTABLE.test(text))) {
        errors.poem = 'In het gedicht staan tekens die het pdf niet kan drukken, zoals emoji of een ander schrift.';
    }
    if (!proposal.poem.author) errors.author = 'Vul in wie het gedicht schreef.';
    if (!proposal.poem.rights) errors.rights = 'Geef aan waarom je dit gedicht mag gebruiken.';
    if (!proposal.style.color || !proposal.style.font) errors.style = 'Kies een lettertype en een kleur.';
    if (!proposal.measurements) errors.measurements = 'Meet eerst één afstand op de muur.';
    if (!proposal.place) errors.place = 'Vul het adres van de muur in.';
    if (!proposal.applicant.name) errors.name = 'Vul je naam in.';
    return {proposal, errors};
}

export function cleanEmail(value) {
    const email = clean(value, 254).toLowerCase();
    return EMAIL.test(email) ? email : null;
}
