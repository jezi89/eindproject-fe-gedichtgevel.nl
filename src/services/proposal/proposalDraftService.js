/** Concept van het muurvoorstel of de poster; verdwijnt als het tabblad dichtgaat. */
const KEY = 'gedichtgevel-muurvoorstel';

export function loadProposalDraft(key = KEY) {
    try {
        return JSON.parse(sessionStorage.getItem(key));
    } catch {
        return null;
    }
}

export function clearProposalDraft() {
    try {
        sessionStorage.removeItem(KEY);
    } catch {
        // Geblokkeerde opslag bewaart ook niets
    }
}

export function saveProposalDraft(draft, key = KEY) {
    try {
        sessionStorage.setItem(key, JSON.stringify(draft));
    } catch {
        // Opslag vol of geblokkeerd: de maker werkt gewoon door
    }
}
