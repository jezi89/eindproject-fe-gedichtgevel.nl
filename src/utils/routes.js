/** Pagina's die het hele scherm gebruiken; het menu ligt daar als laag overheen. */
const FULL_SCREEN = ['/designgevel', '/muurvoorstel/maken', '/poster/maken'];

export const isFullScreenRoute = (pathname) => FULL_SCREEN.some((path) => pathname.startsWith(path));
