import {useCallback, useEffect, useMemo, useState} from 'react';
import {CanvasDataService} from '@/services/canvas/canvasDataService.js';
import {loadProposalDraft, saveProposalDraft} from '@/services/proposal/proposalDraftService.js';
import {FREE_POEMS} from '@/data/proposal/freePoems.js';

const EMPTY_POEM = {title: '', author: '', text: '', rights: null};
export const PROPOSAL_DETAILS = {place: '', motivation: '', name: '', organisation: '', email: ''};

/** Onder in beeld, waar meestal geen gedicht staat. */
const DEFAULT_REFERENCE = {from: {x: 0.25, y: 0.9}, to: {x: 0.75, y: 0.9}, cm: null};

function getInitialState(emptyDetails, draftKey) {
    const draft = loadProposalDraft(draftKey);
    if (draft) return draft;
    // Wie uit de Designgevel komt, neemt zijn gedicht mee
    const chosen = CanvasDataService.getPoemForCanvas();
    return {
        freePoemId: chosen ? null : FREE_POEMS[0].id,
        ownPoem: chosen
            ? {title: chosen.title, author: chosen.author, text: chosen.lines.join('\n'), rights: null}
            : EMPTY_POEM,
        reference: DEFAULT_REFERENCE,
        details: emptyDetails,
    };
}

/** Alles van een bestelling behalve het beeld: gedicht, meting en gegevens. */
export function useProposal({emptyDetails = PROPOSAL_DETAILS, draftKey} = {}) {
    const [state, setState] = useState(() => getInitialState(emptyDetails, draftKey));
    const {freePoemId, ownPoem, reference, details} = state;

    useEffect(() => {
        const timer = setTimeout(() => saveProposalDraft(state, draftKey), 300);
        return () => clearTimeout(timer);
    }, [state, draftKey]);

    const update = useCallback((changes) => setState((prev) => ({...prev, ...changes})), []);

    const poem = useMemo(() => {
        const free = FREE_POEMS.find(({id}) => id === freePoemId);
        if (free) return {id: free.id, title: free.title, author: free.author, lines: free.lines, rights: 'free'};
        const lines = ownPoem.text.split('\n').map((line) => line.trim());
        while (lines.length && !lines.at(-1)) lines.pop();
        while (lines.length && !lines[0]) lines.shift();
        return {id: 'own', title: ownPoem.title.trim(), author: ownPoem.author.trim(), lines, rights: ownPoem.rights};
    }, [freePoemId, ownPoem]);

    return {
        poem, freePoemId, ownPoem, reference, details,
        chooseFreePoem: useCallback((id) => update({freePoemId: id}), [update]),
        updateOwnPoem: useCallback((changes) => setState((prev) => ({
            ...prev, freePoemId: null, ownPoem: {...prev.ownPoem, ...changes},
        })), []),
        updateDetails: useCallback((changes) => setState((prev) => ({
            ...prev, details: {...prev.details, ...changes},
        })), []),
        setReference: useCallback((changes) => setState((prev) => ({
            ...prev, reference: {...prev.reference, ...changes},
        })), []),
        resetReference: useCallback(() => update({reference: DEFAULT_REFERENCE}), [update]),
    };
}
