/**
 * Herkent de delen van een gedicht: strofen, refrein, kwatrijnen, slot.
 * Werkt op regelnummers in `poem.lines`; lege regels scheiden de strofen.
 */

const MIN_LINES_FOR_PARTS = 5; // korter hoort bij elkaar, zoals een haiku
const SONNET_LINES = 14;

const isBlank = (line) => !line?.trim();
const range = (start, length) => Array.from({length}, (_, i) => start + i);

/** Splitst ruwe tekst in regels en houdt witregels tussen strofen als lege regel. */
export function splitPoemLines(text) {
    const lines = text
        .split(/<br\s*\/?>[ \t]*(?:\r\n|\r|\n)?|\r\n|\r|\n/i)
        .map((line) => line.trim())
        .filter((line, i, all) => line || (i > 0 && all[i - 1]));
    while (lines.length && !lines.at(-1)) lines.pop();
    return lines;
}

function splitOnBlankLines(lines) {
    const stanzas = [];
    lines.forEach((line, index) => {
        if (isBlank(line)) return;
        const continues = index > 0 && !isBlank(lines[index - 1]);
        if (continues) stanzas.at(-1).push(index);
        else stanzas.push([index]);
    });
    return stanzas;
}

const lastSound = (line) => line.toLowerCase().replace(/[^\p{L}]/gu, '').slice(-3);

/** Veertien regels met de bouw van een sonnet; anders null. */
function getSonnetParts(lines, stanzas) {
    const verses = stanzas.flat();
    if (verses.length !== SONNET_LINES) return null;

    const lengths = stanzas.map((stanza) => stanza.length).join('-');
    const hasCouplet = lastSound(lines[verses[12]]) === lastSound(lines[verses[13]]);
    const isEnglish = lengths === '4-4-4-2' || (lengths === '14' && hasCouplet);
    const isItalian = ['4-4-3-3', '8-6', '4-4-6', '8-3-3'].includes(lengths) || (lengths === '14' && !hasCouplet);
    if (!isEnglish && !isItalian) return null;

    const cut = (start, length) => range(start, length).map((i) => verses[i]);
    return isEnglish
        ? {
            stanzas: [cut(0, 4), cut(4, 4), cut(8, 4), cut(12, 2)],
            parts: [
                {label: 'Eerste kwatrijn', lines: cut(0, 4)},
                {label: 'Wending', lines: cut(8, 4)},
                {label: 'Slotcouplet', lines: cut(12, 2)},
            ],
        }
        : {
            stanzas: [cut(0, 4), cut(4, 4), cut(8, 3), cut(11, 3)],
            parts: [
                {label: 'Eerste kwatrijn', lines: cut(0, 4)},
                {label: 'Wending', lines: cut(8, 3)},
                {label: 'Laatste terzine', lines: cut(11, 3)},
            ],
        };
}

/** Het eerste blok regels dat later letterlijk terugkomt. */
function getRefrain(lines, stanzas) {
    const normalize = (line) => line.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
    const counts = new Map();
    stanzas.flat().forEach((index) => {
        const key = normalize(lines[index]);
        counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    const repeats = (index) => counts.get(normalize(lines[index])) > 1;

    for (const stanza of stanzas) {
        const start = stanza.findIndex(repeats);
        if (start === -1) continue;
        const end = stanza.findIndex((index, i) => i > start && !repeats(index));
        return stanza.slice(start, end === -1 ? undefined : end);
    }
    return null;
}

/**
 * @returns {{form: string|null, stanzas: number[][], parts: {label: string, lines: number[]}[]}}
 * `parts` zijn de snelle keuzes, hooguit vier en zonder dubbele.
 */
export function analyzePoem(lines) {
    const stanzas = splitOnBlankLines(lines);
    const verses = stanzas.flat();
    if (verses.length < MIN_LINES_FOR_PARTS) return {form: null, stanzas, parts: []};

    const sonnet = getSonnetParts(lines, stanzas);
    if (sonnet) return {form: 'Sonnet', ...sonnet};

    const refrain = getRefrain(lines, stanzas);
    const candidates = [{label: 'Eerste regel', lines: verses.slice(0, 1)}];
    if (stanzas.length > 1) {
        candidates.push({label: 'Eerste strofe', lines: stanzas[0]});
        if (refrain) candidates.push({label: 'Refrein', lines: refrain});
        candidates.push({label: 'Laatste strofe', lines: stanzas.at(-1)});
    } else {
        candidates.push({label: 'Eerste vier regels', lines: verses.slice(0, 4)});
        if (refrain) candidates.push({label: 'Refrein', lines: refrain});
        candidates.push({label: 'Laatste twee regels', lines: verses.slice(-2)});
    }

    const seen = new Set();
    const parts = candidates.filter((part) => {
        const key = part.lines.join();
        return !seen.has(key) && seen.add(key);
    });
    return {form: refrain && stanzas.length > 1 ? 'Gedicht met refrein' : null, stanzas, parts};
}
