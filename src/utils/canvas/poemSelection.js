/**
 * Welke delen van het gedicht staan op de muur, en in welke losse blokken?
 *
 * Een selectie is `null` (het hele gedicht) of
 * {title, author, lines: number[], loose}. Beide editors tekenen het resultaat
 * van getVisiblePoem; de plek van losse blokken zit in de lineOverrides van
 * desktop, zodat je ze daar per regel verder kunt bewerken.
 */

export const TITLE_INDEX = -2;
export const AUTHOR_INDEX = -1;
export const MAX_BLOCKS = 3;

const AUTHOR_GAP = 14; // ruimte tussen de laatste regel en de naam eronder

const isBlank = (line) => !line?.trim();

export function selectEverything(poem) {
    return {
        title: true,
        author: true,
        lines: poem.lines.flatMap((line, i) => (isBlank(line) ? [] : [i])),
        loose: false,
    };
}

/** Alles gekozen en niets los is hetzelfde als geen selectie. */
export function simplifySelection(poem, selection) {
    const all = selectEverything(poem);
    const isEverything = selection.title && selection.author && !selection.loose
        && selection.lines.length === all.lines.length;
    return isEverything ? null : selection;
}

/**
 * Het gedicht zoals het op de muur komt. Waar regels zijn weggelaten of een
 * strofe eindigt, staat een lege regel.
 */
export function getVisiblePoem(poem, selection) {
    if (!selection) return {...poem, showTitle: true, showAuthor: true};

    const lines = [];
    selection.lines.forEach((index, i) => {
        if (i > 0 && selection.lines[i - 1] !== index - 1) lines.push('');
        lines.push(poem.lines[index]);
    });
    return {...poem, lines, showTitle: selection.title, showAuthor: selection.author};
}

/**
 * Verdeelt het zichtbare gedicht in blokken van regelnummers. De titel hoort bij
 * het eerste blok. De dichter staat onder de titel, of zonder titel onderaan.
 */
export function getBlocks(visible, isLoose, stanzaStarts = new Set()) {
    const runs = [];
    visible.lines.forEach((line, index) => {
        if (isBlank(line)) return;
        const startsBlock = isLoose && (isBlank(visible.lines[index - 1]) || stanzaStarts.has(index));
        if (!runs.length || startsBlock) runs.push([index]);
        else runs.at(-1).push(index);
    });
    if (!runs.length) runs.push([]);

    if (visible.showAuthor) {
        if (visible.showTitle) runs[0].unshift(AUTHOR_INDEX);
        else runs.at(-1).push(AUTHOR_INDEX);
    }
    if (visible.showTitle) runs[0].unshift(TITLE_INDEX);
    return runs;
}

/** Begin van elke strofe, geteld in de zichtbare regels. */
export function getStanzaStarts(selection, stanzas) {
    const firstLines = new Set(stanzas.map((stanza) => stanza[0]));
    const starts = new Set();
    let visibleIndex = 0;
    selection?.lines.forEach((index, i) => {
        if (i > 0 && selection.lines[i - 1] !== index - 1) visibleIndex += 1;
        if (firstLines.has(index)) starts.add(visibleIndex);
        visibleIndex += 1;
    });
    return starts;
}

/** Hoogte van titel, dichter en regels; gelijk aan useResponsiveTextPosition. */
export function getLineY(index, visible, {fontSize, lineHeight}) {
    const authorY = fontSize * 1.5 + 20;
    const poemY = authorY + fontSize * 0.75 + 20;
    if (index === TITLE_INDEX) return 0;
    if (index === AUTHOR_INDEX) {
        return visible.showTitle ? authorY : poemY + visible.lines.length * lineHeight + AUTHOR_GAP;
    }
    return poemY + index * lineHeight;
}

/** De verschuiving per regel zoals de desktop-editor die bewaart. */
export function toLineOverrides(blocks, offsets, visible, layout) {
    const overrides = {};
    blocks.forEach((block, i) => {
        const {x, y} = offsets[i] ?? {x: 0, y: 0};
        block.forEach((index) => {
            const isMovedAuthor = index === AUTHOR_INDEX && !visible.showTitle;
            const shift = isMovedAuthor
                ? getLineY(index, visible, layout) - getLineY(index, {...visible, showTitle: true}, layout)
                : 0;
            if (x || y || shift) overrides[index] = {xOffset: x, yOffset: y + shift};
        });
    });
    return overrides;
}

/** Haalt de verschuiving van elk blok terug uit de lineOverrides. */
export function toBlockOffsets(blocks, lineOverrides = {}) {
    return blocks.map((block) => {
        const {xOffset = 0, yOffset = 0} = lineOverrides[block.find((index) => index !== AUTHOR_INDEX)] ?? {};
        return {x: xOffset, y: yOffset};
    });
}
