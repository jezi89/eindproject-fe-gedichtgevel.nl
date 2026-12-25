import {readFile} from 'node:fs/promises';

const line = (role, text, baseline, width) => ({role, text, left: (170 - width) / 2, width, capHeight: role === 'title' ? 9.6 : 7.1, baseline});

/** Een compleet, geldig voorstel zoals de browser het instuurt. */
export const createProposal = (changes = {}) => ({
    poem: {
        title: '',
        author: 'Guido Gezelle',
        lines: ['Mij spreekt de blomme een tale,', 'mij is het kruid beleefd,', 'mij groet het altemale,', 'dat God geschapen heeft!'],
        rights: 'free',
    },
    style: {font: 'EB Garamond', colorName: 'Kalkwit', color: '#f3ead8', paint: 'Verweerd'},
    measurements: {
        width: 170,
        height: 82,
        outline: [{x: 0.14, y: 0.3}, {x: 0.86, y: 0.3}, {x: 0.86, y: 0.6}, {x: 0.14, y: 0.6}],
        reference: {from: {x: 0.08, y: 0.95}, to: {x: 0.08, y: 0.1}, cm: 210},
        lines: [
            line('author', 'Guido Gezelle', 8, 48),
            line('line', 'Mij spreekt de blomme een tale,', 32, 170),
            line('line', 'mij is het kruid beleefd,', 48, 132),
            line('line', 'mij groet het altemale,', 64, 126),
            line('line', 'dat God geschapen heeft!', 82, 131),
        ],
    },
    place: 'Voorbeeldstraat 12, Rijswijk',
    motivation: 'De voortuinen in de straat zijn de afgelopen jaren groener geworden. Dit gedicht gaat over planten die iets terugzeggen.\n\nDe muur is nu grijs en trekt graffiti aan. Kinderen lopen er elke dag langs naar school.',
    applicant: {name: 'Noor de Vries', organisation: 'Bewonersgroep Voorbeeldstraat'},
    ...changes,
});

export const createPoster = (changes = {}) => ({
    poem: createProposal().poem,
    letters: 'Messing',
    recipient: {name: 'Noor de Vries', street: 'Voorbeeldstraat 12', postalCode: '2282br', city: 'Rijswijk', country: 'NL'},
    ...changes,
});

export async function readFonts() {
    const read = (name) => readFile(new URL(`../fonts/Bitter-${name}.ttf`, import.meta.url));
    const [regular, bold, italic] = await Promise.all(['Regular', 'Bold', 'Italic'].map(read));
    return {regular, bold, italic};
}
