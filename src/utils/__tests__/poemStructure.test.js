import {describe, expect, it} from 'vitest';
import {analyzePoem, splitPoemLines} from '../poem/poemStructure.js';
import {
    getBlocks, getStanzaStarts, getVisiblePoem, selectEverything, simplifySelection,
    toBlockOffsets, toLineOverrides,
} from '../canvas/poemSelection.js';
import {BASE_LAYOUT} from '../../data/canvas/mobileEditorOptions.js';

const labels = (lines) => analyzePoem(lines).parts.map((part) => part.label);
const numbered = (count) => Array.from({length: count}, (_, i) => `regel ${String.fromCharCode(97 + i)}`);

describe('splitPoemLines', () => {
    it('houdt strofen uit elkaar, ook met <br> uit de database', () => {
        expect(splitPoemLines('een<br>twee<br><br />drie')).toEqual(['een', 'twee', '', 'drie']);
        expect(splitPoemLines('een<br>\ntwee<br>\n<br>\n<br>\ndrie\n\n')).toEqual(['een', 'twee', '', 'drie']);
        expect(splitPoemLines('een\r\ntwee')).toEqual(['een', 'twee']);
    });
});

describe('analyzePoem', () => {
    it('laat korte gedichten heel', () => {
        expect(analyzePoem(['oude vijver', 'een kikker springt', 'geluid']).parts).toEqual([]);
    });

    it('noemt de delen van een sonnet, met en zonder witregels', () => {
        const lines = numbered(14).map((line, i) => line + 'xyzpqrstuvwklm'[i].repeat(3));
        const spaced = [...lines.slice(0, 4), '', ...lines.slice(4, 8), '', ...lines.slice(8, 11), '', ...lines.slice(11)];
        expect(analyzePoem(lines).form).toBe('Sonnet');
        expect(labels(lines)).toEqual(['Eerste kwatrijn', 'Wending', 'Laatste terzine']);
        expect(analyzePoem(spaced).parts[1].lines).toEqual([10, 11, 12]);
    });

    it('herkent het slotcouplet van een Engels sonnet', () => {
        const lines = numbered(14);
        lines[12] = 'So long as men can breathe';
        lines[13] = 'and this gives life to breathe';
        expect(labels(lines)).toContain('Slotcouplet');
    });

    it('vindt het refrein', () => {
        const lines = ['a een', 'a twee', '', 'zing mee', 'nog eens', '', 'b een', 'b twee', '', 'Zing mee!', 'nog eens'];
        const refrain = analyzePoem(lines).parts.find((part) => part.label === 'Refrein');
        expect(refrain.lines).toEqual([3, 4]);
    });

    it('geeft geen dubbele keuzes', () => {
        expect(labels(['kop', '', 'b', 'c', 'd', 'e'])).toEqual(['Eerste regel', 'Laatste strofe']);
    });
});

describe('poemSelection', () => {
    const poem = {title: 'Titel', author: 'Dichter', lines: ['a', 'b', '', 'c', 'd', 'e']};
    const select = (changes) => ({title: false, author: true, lines: [], loose: false, ...changes});

    it('ziet alles gekozen als geen selectie', () => {
        expect(simplifySelection(poem, selectEverything(poem))).toBeNull();
        expect(getVisiblePoem(poem, null).lines).toEqual(poem.lines);
    });

    it('zet wit waar regels zijn weggelaten', () => {
        expect(getVisiblePoem(poem, select({lines: [0, 3, 5]})).lines).toEqual(['a', '', 'c', '', 'e']);
    });

    it('zet de dichter onderaan het laatste blok als de titel weg is', () => {
        const visible = getVisiblePoem(poem, select({lines: [0, 1, 4]}));
        expect(getBlocks(visible, true)).toEqual([[0, 1], [3, -1]]);
        expect(getBlocks(visible, false)).toEqual([[0, 1, 3, -1]]);
    });

    it('splitst strofen zonder witregel ook in blokken', () => {
        const lines = ['a', 'b', 'c', 'd'];
        const selection = select({author: false, lines: [0, 1, 2, 3], loose: true});
        const starts = getStanzaStarts(selection, [[0, 1], [2, 3]]);
        expect(getBlocks(getVisiblePoem({...poem, lines}, selection), true, starts)).toEqual([[0, 1], [2, 3]]);
    });

    it('krijgt de verschuiving van blokken terug via de regels van desktop', () => {
        const visible = getVisiblePoem(poem, select({lines: [0, 1, 4]}));
        const blocks = getBlocks(visible, true);
        const offsets = [{x: 12, y: -5}, {x: -40, y: 90}];
        const overrides = toLineOverrides(blocks, offsets, visible, BASE_LAYOUT);
        expect(overrides[1]).toEqual({xOffset: 12, yOffset: -5});
        expect(toBlockOffsets(blocks, overrides)).toEqual(offsets);
    });
});
