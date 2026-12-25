const wall = (slug, name) => ({
    url: `/walls/${slug}.webp`,
    thumbnail: `/walls/${slug}-klein.webp`,
    alt: name,
    source: 'preset',
    width: 1280,
    height: 1600,
});

export const WALLS = [
    wall('verweerd-stuc', 'Verweerd stuc'),
    wall('oude-baksteen', 'Oude baksteen'),
    wall('baksteen', 'Baksteen'),
    wall('afgebladderd', 'Afgebladderde muur'),
    wall('rood-stuc', 'Rood stuc'),
    wall('groene-loods', 'Groene loods'),
];

export const FONTS = [
    'Quilty',
    'EB Garamond',
    'Arvo',
    'Bebas Neue',
    'Special Elite',
    'Pacifico',
];

export const COLORS = [
    {name: 'Kalkwit', value: '#f3ead8'},
    {name: 'Zwart', value: '#1c1a17'},
    {name: 'Oker', value: '#c8963e'},
    {name: 'Steenrood', value: '#9c321e'},
    {name: 'Delfts blauw', value: '#274e78'},
    {name: 'Grachtengroen', value: '#1f4d3a'},
];

/** Waarden voor de muurverf-shader in wallPaintRenderer.js. */
export const PAINTS = {
    vers: {name: 'Vers', cover: 0.97, wear: 0, chalk: 0},
    verweerd: {name: 'Verweerd', cover: 0.92, wear: 0.85, chalk: 0},
    krijt: {name: 'Krijt', cover: 0.95, wear: 0.1, chalk: 1},
};

/** Zelfde verhoudingen als de desktop-editor, zodat een ontwerp daar gelijk uitkomt. */
export const BASE_LAYOUT = {
    fontSize: 36,
    lineHeight: 54,
    letterSpacing: 0,
    textAlign: 'center',
    fontWeight: 'normal',
    fontStyle: 'normal',
};
