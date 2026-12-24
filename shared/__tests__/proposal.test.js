import {readFile} from 'node:fs/promises';
import {describe, expect, it} from 'vitest';
import {PDFDocument} from '@cantoo/pdf-lib';
import {buildProposalPdf} from '../proposal/buildPdf.js';
import {formatCm, formatEuro} from '../proposal/format.js';
import {cleanEmail, validateProposal} from '../proposal/schema.js';
import {createProposal, readFonts} from './fixtures.js';

const withPoem = (poem) => validateProposal(createProposal({poem: {...createProposal().poem, ...poem}}));

describe('voorstel controleren', () => {
    it('laat een compleet voorstel door en gooit onbekende velden weg', () => {
        const {proposal, errors} = validateProposal({...createProposal(), extra: 'x', poem: {...createProposal().poem, html: '<b>'}});
        expect(errors).toEqual({});
        expect(JSON.stringify(proposal)).not.toMatch(/extra|html/);
    });

    it('benoemt alles wat nog mist', () => {
        expect(Object.keys(validateProposal({}).errors).sort())
            .toEqual(['author', 'measurements', 'name', 'place', 'poem', 'rights', 'style']);
        expect(Object.keys(validateProposal(null).errors)).toHaveLength(7);
    });

    it('weigert een schrift dat het pdf niet kan drukken, maar kent accenten en Cyrillisch', () => {
        expect(withPoem({lines: ['\u6625\u7720\u4e0d\u899a\u6681']}).errors.poem).toBeTruthy();
        expect(withPoem({lines: ['Çağrı, naïef, Łódź, Привет, ’s nachts — €']}).errors.poem).toBeUndefined();
    });

    it('laat een emoji in het adres stil weg', () => {
        const {proposal, errors} = validateProposal(createProposal({place: 'Dorpsstraat 1 \u{1F600}, Rijswijk'}));
        expect(errors.place).toBeUndefined();
        expect(proposal.place).toBe('Dorpsstraat 1 , Rijswijk');
    });

    it('weigert onzin in de maten', () => {
        for (const width of [Infinity, -1, 0, '170', 1e9]) {
            const {errors} = validateProposal(createProposal({measurements: {...createProposal().measurements, width}}));
            expect(errors.measurements).toBeTruthy();
        }
    });

    it('bewaart witregels tussen strofen', () => {
        expect(withPoem({lines: ['een', '', 'twee']}).proposal.poem.lines).toEqual(['een', '', 'twee']);
    });

    it('herkent e-mailadressen', () => {
        expect(cleanEmail(' Noor@Voorbeeld.NL ')).toBe('noor@voorbeeld.nl');
        for (const value of ['noor', 'noor@', 'a b@c.nl', 'a@b', null, {}]) expect(cleanEmail(value)).toBeNull();
    });
});

describe('getallen', () => {
    it('schrijft maten en prijzen zoals je ze in Nederland leest', () => {
        expect(formatCm(170.4)).toBe('170\u00a0cm');
        expect(formatCm(7.1)).toBe('7\u00a0cm');
        expect(formatCm(7.4)).toBe('7,5\u00a0cm');
        expect(formatCm(1250)).toBe('1.250\u00a0cm');
        expect(formatEuro(4900)).toBe('€\u00a049');
        expect(formatEuro(4950)).toBe('€\u00a049,50');
    });
});

describe('pdf', () => {
    const build = async (changes, options) => {
        const {proposal, errors} = validateProposal(createProposal(changes));
        expect(errors).toEqual({});
        const image = await readFile(new URL('../../server/__tests__/muur.jpg', import.meta.url));
        return PDFDocument.load(await buildProposalPdf({proposal, image, fonts: await readFonts(), ...options}));
    };

    it('heeft acht pagina\'s, en het voorbeeld drie', async () => {
        expect((await build()).getPageCount()).toBe(8);
        expect((await build({}, {preview: true})).getPageCount()).toBe(3);
    });

    it('loopt door op een nieuwe pagina bij een lang gedicht', async () => {
        const text = 'Een regel die precies lang genoeg is om op te vallen in het voorstel';
        const lines = Array(60).fill(text);
        const measurements = {
            ...createProposal().measurements,
            lines: lines.map((line, i) => ({role: 'line', text: line, left: 0, width: 170, capHeight: 3, baseline: i * 5})),
        };
        const pdf = await build({poem: {...createProposal().poem, lines}, measurements, motivation: 'woord '.repeat(150)});
        expect(pdf.getPageCount()).toBeGreaterThan(9);
    });
});
