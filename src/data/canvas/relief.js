/** Lettertypen als bestand: voor ruimtelijke letters is de omtrek nodig, niet alleen het plaatje. */
export const RELIEF_FONTS = {
    'EB Garamond': '/beeld/letters/EBGaramond.ttf',
    Arvo: '/beeld/letters/Arvo-Bold.ttf',
    'Bebas Neue': '/beeld/letters/BebasNeue-Regular.ttf',
    'Special Elite': '/beeld/letters/SpecialElite-Regular.ttf',
    Pacifico: '/beeld/letters/Pacifico-Regular.ttf',
};

/**
 * Dikte (`depth`), afstand tot de muur (`gap`) en afschuining (`bevel`) zijn een
 * deel van de hoofdletterhoogte.
 * `tones` loopt van diep naar licht, `streaks` is hoe geborsteld het oogt en
 * `sheen` hoe sterk de lucht erin spiegelt als brede lichte en donkere banen.
 */
export const RELIEF_MATERIALS = {
    messing: {
        name: 'Messing', tones: ['#8f4a0c', '#e08a1c', '#ffbf45', '#fff2c4'], streaks: 0.5, contrast: 0.4, sheen: 0.62,
        metallic: 0.12, roughness: 0.32, depth: 0.2, gap: 0.14, bevel: 0.018,
    },
    cortenstaal: {
        name: 'Cortenstaal', tones: ['#6e2f14', '#a8501f', '#cf7230', '#eba764'], streaks: 0, contrast: 0.85, sheen: 0,
        metallic: 0.1, roughness: 0.9, depth: 0.13, gap: 0.16, bevel: 0.01,
    },
    steen: {
        name: 'Witte steen', tones: ['#c9c1b2', '#e6dfd1', '#f3eee3', '#fffdf8'], streaks: 0, contrast: 0.45, sheen: 0,
        metallic: 0, roughness: 0.85, depth: 0.3, gap: 0, bevel: 0.016,
    },
};

/** Waar de zon staat, gezien vanaf de muur: x naar rechts, y omhoog, z naar de kijker. */
export const LIGHTS = {
    links: {name: 'Links', direction: {x: -0.75, y: 1.05, z: 1}},
    rechts: {name: 'Rechts', direction: {x: 0.75, y: 1.05, z: 1}},
    laag: {name: 'Laag', direction: {x: -1.5, y: 0.35, z: 1}},
};
