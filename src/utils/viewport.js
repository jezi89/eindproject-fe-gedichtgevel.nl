/**
 * Eén bron van waarheid voor "is dit een telefoon?".
 * Een liggende telefoon is breder dan 768px maar heeft geen ruimte voor de
 * desktop-panelen; daarom telt ook een laag scherm mee.
 */
export const MOBILE_MAX_WIDTH = 768;
export const MOBILE_MAX_HEIGHT = 500;

export function isMobileViewport(
    width = typeof window !== 'undefined' ? window.innerWidth : 1920,
    height = typeof window !== 'undefined' ? window.innerHeight : 1080
) {
    return width <= MOBILE_MAX_WIDTH || height <= MOBILE_MAX_HEIGHT;
}

/** Schermdichtheid, begrensd op 2: scherper zie je niet, het kost wel GPU-geheugen. */
export function getRenderResolution() {
    return Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
}
