import {useState} from 'react';
import {FREE_POEMS} from '@/data/proposal/freePoems.js';
import {LIMITS} from '@shared/proposal/schema.js';
import editor from '../../MobileEditor/MobileEditor.module.scss';
import styles from '../ProposalMaker.module.scss';

const RIGHTS_OPTIONS = [
    {value: 'own', label: 'Ik heb het zelf geschreven'},
    {value: 'permission', label: 'Ik heb toestemming van de dichter of de erven'},
    {value: 'free', label: 'De dichter is langer dan zeventig jaar dood'},
];

export function TextStep({proposal}) {
    const {freePoemId, ownPoem, chooseFreePoem, updateOwnPoem} = proposal;
    const [isOwn, setIsOwn] = useState(!freePoemId);

    const showOwn = () => {
        setIsOwn(true);
        if (ownPoem.text.trim()) updateOwnPoem({});
    };

    return (
        <>
            <div className={editor.paints} role="group" aria-label="Soort gedicht">
                <button type="button" className={editor.paint} aria-pressed={!isOwn} onClick={() => setIsOwn(false)}>
                    Rechtenvrij
                </button>
                <button type="button" className={editor.paint} aria-pressed={isOwn} onClick={showOwn}>
                    Eigen tekst
                </button>
            </div>

            {!isOwn && (
                <ul className={styles.poems}>
                    {FREE_POEMS.map((poem) => (
                        <li key={poem.id}>
                            <button type="button" aria-pressed={poem.id === freePoemId} onClick={() => chooseFreePoem(poem.id)}>
                                <span>{poem.title || poem.lines[0].replace(/[,;]$/, '')}</span>
                                <small>{poem.author}, {poem.lines.filter(Boolean).length} regels</small>
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {isOwn && (
                <div className={styles.fields}>
                    <label>
                        Gedicht
                        <textarea
                            rows={6}
                            value={ownPoem.text}
                            onChange={(event) => updateOwnPoem({text: event.target.value})}
                        />
                    </label>
                    <label>
                        Titel (mag leeg blijven)
                        <input
                            value={ownPoem.title}
                            maxLength={LIMITS.title}
                            onChange={(event) => updateOwnPoem({title: event.target.value})}
                        />
                    </label>
                    <label>
                        Dichter
                        <input
                            value={ownPoem.author}
                            maxLength={LIMITS.author}
                            onChange={(event) => updateOwnPoem({author: event.target.value})}
                        />
                    </label>
                    <fieldset>
                        <legend>Waarom mag je dit gedicht gebruiken?</legend>
                        {RIGHTS_OPTIONS.map(({value, label}) => (
                            <label key={value} className={styles.choice}>
                                <input
                                    type="radio"
                                    name="rights"
                                    checked={ownPoem.rights === value}
                                    onChange={() => updateOwnPoem({rights: value})}
                                />
                                {label}
                            </label>
                        ))}
                    </fieldset>
                </div>
            )}
        </>
    );
}
