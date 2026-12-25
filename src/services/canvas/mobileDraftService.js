/**
 * Concept van de mobiele editor. Android sluit een tabblad vaak af zodra de
 * camera opent, en inloggen gaat via een andere pagina: zonder concept is je
 * werk dan weg. Verdwijnt vanzelf als het tabblad dichtgaat.
 */
const KEY = 'gedichtgevel-mobiel-concept';

export function loadDraft() {
    try {
        return JSON.parse(sessionStorage.getItem(KEY));
    } catch {
        return null;
    }
}

export function saveDraft(draft) {
    try {
        sessionStorage.setItem(KEY, JSON.stringify(draft));
    } catch {
        // Opslag vol of geblokkeerd: de editor werkt gewoon door
    }
}
