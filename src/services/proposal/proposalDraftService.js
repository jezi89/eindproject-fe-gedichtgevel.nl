/** Concept van het muurvoorstel; verdwijnt als het tabblad dichtgaat. */
const KEY = 'gedichtgevel-muurvoorstel';

export function loadProposalDraft() {
    try {
        return JSON.parse(sessionStorage.getItem(KEY));
    } catch {
        return null;
    }
}

export function saveProposalDraft(draft) {
    try {
        sessionStorage.setItem(KEY, JSON.stringify(draft));
    } catch {
        // Opslag vol of geblokkeerd: de maker werkt gewoon door
    }
}
