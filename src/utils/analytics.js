/** De code in de link opent een bestelling en hoort dus niet in de statistieken. */
export const hideOrderCode = (event) => ({
    ...event,
    url: event.url.replace(/(\/bestelling\/)[^/?#]+/, '$1code'),
});
