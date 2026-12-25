import {Texture} from 'pixi.js';

const SIZE = 512;

/** Vaste reeks willekeurige getallen: dezelfde poster ziet er elke keer hetzelfde uit. */
function createRandom(seed) {
    let state = seed;
    return () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 2 ** 32;
    };
}

/** Naadloze vlekken: ruis op een raster dat aan de randen rondloopt. */
function createNoise(cells, random, stretch = 1) {
    const columns = Math.max(2, Math.round(cells / stretch));
    const grid = Float32Array.from({length: cells * columns}, random);
    return (x, y) => {
        const u = (x / SIZE) * columns;
        const v = (y / SIZE) * cells;
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const ease = (t) => t * t * (3 - 2 * t);
        const [s, t] = [ease(u - i), ease(v - j)];
        const at = (a, b) => grid[((j + b) % cells) * columns + ((i + a) % columns)];
        return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
    };
}

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Tekent het oppervlak van een materiaal: geborsteld metaal, roest of steen. */
export function createReliefTexture({tones, streaks, contrast, sheen}) {
    const random = createRandom(41);
    const layers = [
        {noise: createNoise(3, random), weight: 0.2},
        {noise: createNoise(11, random), weight: 0.3},
        {noise: createNoise(40, random), weight: 0.28},
        {noise: createNoise(170, random), weight: 0.22},
    ];
    const brushed = createNoise(512, random, 40);
    const colors = tones.map(parse);
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const context = canvas.getContext('2d');
    const image = context.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
            let value = layers.reduce((sum, {noise, weight}) => sum + noise(x, y) * weight, 0);
            value = value * (1 - streaks * 0.45) + brushed(x, y) * streaks * 0.45;
            // Schuine banen die over de rand van het plaatje doorlopen
            const angle = ((x + y * 2) / SIZE) * Math.PI * 2;
            const shine = Math.sin(angle) * 0.7 + Math.sin(angle * 3 + 1) * 0.3;
            value = 0.56 + (value - 0.5) * contrast * 1.9 + shine * sheen * 0.42;
            value = Math.min(Math.max(value, 0), 0.999) * (colors.length - 1);
            const index = Math.floor(value);
            const mix = value - index;
            const offset = (y * SIZE + x) * 4;
            for (let c = 0; c < 3; c++) {
                image.data[offset + c] = colors[index][c] * (1 - mix) + colors[index + 1][c] * mix;
            }
            image.data[offset + 3] = 255;
        }
    }
    context.putImageData(image, 0, 0);
    const texture = Texture.from({resource: canvas, autoGenerateMipmaps: true}, true);
    texture.source.style.addressMode = 'repeat';
    texture.source.style.update();
    return texture;
}
