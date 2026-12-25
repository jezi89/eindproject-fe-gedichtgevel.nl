import {
    getBlocks, getStanzaStarts, getVisiblePoem, MAX_BLOCKS, selectEverything,
} from '@/utils/canvas/poemSelection.js';
import styles from '../MobileEditor.module.scss';

const hasAll = (selected, lines) => lines.every((line) => selected.includes(line));
const sortLines = (lines) => [...new Set(lines)].sort((a, b) => a - b);

/**
 * Kies wat er op de muur komt: tik op een regel, op de kantlijn voor een hele
 * strofe, of op een snelle keuze. De muur erboven verandert direct mee.
 */
export function LinePicker({design, poem, onDone}) {
    const {selection, structure, select} = design;
    const everything = selectEverything(poem);
    const current = selection ?? everything;
    const {lines, loose} = current;

    const looseBlocks = getBlocks(
        getVisiblePoem(poem, current), true, getStanzaStarts(current, structure.stanzas)
    ).length;
    const canLoosen = looseBlocks > 1 && looseBlocks <= MAX_BLOCKS;

    const change = (changes) => {
        const next = {...current, ...changes};
        if (!next.lines.length) return; // een lege muur is geen ontwerp
        const nextBlocks = getBlocks(
            getVisiblePoem(poem, next), true, getStanzaStarts(next, structure.stanzas)
        ).length;
        select({...next, loose: next.loose && nextBlocks > 1 && nextBlocks <= MAX_BLOCKS});
    };

    const toggleLines = (target) => change({
        lines: hasAll(lines, target)
            ? lines.filter((line) => !target.includes(line))
            : sortLines([...lines, ...target]),
    });

    // Een los stuk krijgt de naam van de dichter mee, niet de titel
    const choosePart = (part) => select({title: false, author: true, lines: part.lines, loose: false});
    const isPart = (part) => !current.title && part.lines.join() === lines.join();

    return (
        <div className={styles.picker}>
            <div className={styles.parts} role="group" aria-label={structure.form ?? 'Snelle keuzes'}>
                <button
                    type="button"
                    className={styles.part}
                    aria-pressed={!selection || (current.title && lines.length === everything.lines.length)}
                    onClick={() => select(everything)}
                >
                    Hele gedicht
                </button>
                {structure.parts.map((part) => (
                    <button
                        key={part.label}
                        type="button"
                        className={styles.part}
                        aria-pressed={isPart(part)}
                        onClick={() => choosePart(part)}
                    >
                        {part.label}
                    </button>
                ))}
            </div>

            <div className={styles.lines}>
                <button
                    type="button"
                    className={`${styles.line} ${styles.titleLine}`}
                    aria-pressed={current.title}
                    onClick={() => change({title: !current.title})}
                >
                    {poem.title}
                </button>
                <button
                    type="button"
                    className={`${styles.line} ${styles.authorLine}`}
                    aria-pressed={current.author}
                    onClick={() => change({author: !current.author})}
                >
                    {poem.author}
                </button>

                {structure.stanzas.map((stanza, index) => (
                    <div key={stanza[0]} className={styles.stanza}>
                        <button
                            type="button"
                            className={styles.margin}
                            aria-label={`Strofe ${index + 1}`}
                            aria-pressed={hasAll(lines, stanza)}
                            onClick={() => toggleLines(stanza)}
                        />
                        <div className={styles.stanzaLines}>
                            {stanza.map((line) => (
                                <button
                                    key={line}
                                    type="button"
                                    className={styles.line}
                                    aria-pressed={lines.includes(line)}
                                    onClick={() => toggleLines([line])}
                                >
                                    {poem.lines[line]}
                                </button>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {looseBlocks > MAX_BLOCKS && (
                <p className={styles.hint}>Losmaken kan met hooguit {MAX_BLOCKS} stukken. Dit zijn er {looseBlocks}.</p>
            )}
            <div className={styles.actions}>
                <button
                    type="button"
                    className={styles.button}
                    aria-pressed={Boolean(loose)}
                    disabled={!canLoosen}
                    onClick={() => change({loose: !loose})}
                >
                    {loose ? 'Weer vastmaken' : 'Losmaken'}
                </button>
                <button type="button" className={styles.primaryButton} onClick={onDone}>
                    Klaar
                </button>
            </div>
        </div>
    );
}
