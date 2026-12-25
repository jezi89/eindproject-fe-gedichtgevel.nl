/**
 * Muren voor wie geen eigen foto gebruikt. Poly Haven, CC0. Het licht komt van
 * linksboven en zit in het beeld, dus de letters krijgen hier dezelfde zon.
 */
const wall = (slug, name) => ({
    url: `/beeld/posters/muur-${slug}.webp`,
    thumbnail: `/beeld/posters/muur-${slug}-klein.webp`,
    printUrl: `/beeld/posters/muur-${slug}-druk.webp`,
    alt: name,
    source: 'preset',
    light: 'links',
    width: 1200,
    height: 1800,
});

export const POSTER_WALLS = [
    wall('rode-baksteen', 'Rode baksteen'),
    wall('oud-pleister', 'Oud pleisterwerk'),
    wall('blauwe-steen', 'Blauw geverfde steen'),
    wall('rode-verf', 'Gebarsten rode verf'),
    wall('waaltjes', 'Bruine baksteen'),
    wall('grijs-stuc', 'Grijs stucwerk'),
];
