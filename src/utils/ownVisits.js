const DISABLE_KEY = 'va-disable';
const URL_PARAM = 'niet-tellen';

/** Opening the site once with ?niet-tellen stops counting visits from this browser. */
export const rememberOwnBrowser = () => {
    if (!new URLSearchParams(window.location.search).has(URL_PARAM)) return;
    try {
        localStorage.setItem(DISABLE_KEY, '1');
    } catch (error) {
        console.error('Kon niet onthouden dat deze browser niet geteld wordt:', error);
    }
};

/** beforeSend for Vercel Analytics: returning null drops the event before it is sent. */
export const skipOwnVisits = (event) => {
    try {
        return localStorage.getItem(DISABLE_KEY) ? null : event;
    } catch {
        return event;
    }
};
