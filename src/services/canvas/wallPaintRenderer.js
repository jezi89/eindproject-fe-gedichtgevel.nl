import {
    autoDetectRenderer,
    CanvasTextMetrics,
    Color,
    Container,
    GlProgram,
    Matrix,
    Mesh,
    MeshGeometry,
    Rectangle,
    RenderTexture,
    Shader,
    Text,
    Texture,
} from 'pixi.js';
import {PAINTS} from '@/data/canvas/mobileEditorOptions.js';
import {invert, squareToQuad} from '@/utils/canvas/photoPlacement.js';
import {AUTHOR_INDEX, getLineY, MAX_BLOCKS, TITLE_INDEX} from '@/utils/canvas/poemSelection.js';

const MAX_PHOTO_SIZE = 2048;
const MAX_TEXT_SIZE = 2048;
const BOX_MARGIN = 10; // ruimte voor krullen en staartletters
const ANCHOR = {left: 0, center: 0.5, right: 1};
const BLOCKS = Array.from({length: MAX_BLOCKS}, (_, i) => i);
// Legt elk punt buiten de tekst, voor blokken die niet in gebruik zijn
const OFF_WALL = [0, 0, 0, 0, 0, 0, 2, 2, 1];

const VERTEX = `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
    vUV = aUV;
}`;

// Per pixel: zoek op waar die in het gedicht valt en meng verf met de muur.
// De helderheid van de muur ten opzichte van zijn omgeving is het relief:
// voegen en barsten krijgen minder verf en houden hun schaduw.
const FRAGMENT = `
in vec2 vUV;
out vec4 finalColor;
uniform sampler2D uWall;
uniform sampler2D uSoft;
${BLOCKS.map((i) => `uniform sampler2D uText${i};
uniform mat3 uToText${i};
uniform vec2 uBox${i};`).join('\n')}
uniform vec2 uStep;
uniform vec3 uPaint;
uniform float uCover;
uniform float uWear;
uniform float uChalk;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float wallAt(vec2 offset) { return luma(texture(uWall, vUV + offset).rgb); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Dekking van een blok op dit punt; q is de plek in de eenheden van het gedicht
float inkOf(sampler2D ink, mat3 toText, vec2 box, vec2 point, out vec2 q) {
    vec3 t = toText * vec3(point, 1.0);
    vec2 uv = t.xy / t.z;
    vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    q = uv * box;
    return texture(ink, uv).a * inside.x * inside.y * step(0.0, t.z);
}

void main() {
    vec3 wall = texture(uWall, vUV).rgb;
    vec2 slope = vec2(wallAt(vec2(uStep.x, 0.0)) - wallAt(vec2(-uStep.x, 0.0)),
                      wallAt(vec2(0.0, uStep.y)) - wallAt(vec2(0.0, -uStep.y)));

    vec2 point = vUV + slope * uStep * 3.0;
    vec2 q = vec2(0.0);
    vec2 blockQ;
    float mask = 0.0;
    float ink;
${BLOCKS.map((i) => `    ink = inkOf(uText${i}, uToText${i}, uBox${i}, point, blockQ);
    if (ink > mask) { mask = ink; q = blockQ; }`).join('\n')}

    vec3 soft = texture(uSoft, vUV).rgb;
    float around = max(luma(soft), 0.05);
    float relief = luma(wall) / around;
    float light = clamp(0.72 + around * 0.75, 0.75, 1.2);
    float shade = mix(1.0, clamp(relief, 0.3, 1.3), 0.38) * light;

    float patches = noise(q / 5.6) * 0.45 + noise(q / 1.9) * 0.3 + noise(q / 28.0) * 0.25;
    float cover = uCover
        * (1.0 - uWear * smoothstep(0.5, 0.74, patches))
        * mix(mix(0.62, 0.32, uWear), 1.0, smoothstep(0.3, 0.72, relief)); // dunner in de voegen

    float grain = noise(q * 1.1) * 0.55 + noise(q * 0.45) * 0.45;
    float chalk = smoothstep(0.3, 0.72, grain * 0.75 + (relief - 0.75) * 0.7);
    cover *= mix(1.0, chalk, uChalk);

    vec3 paint = uPaint * shade + (wall - soft) * 0.22;
    finalColor = vec4(mix(wall, paint, mask * cover), 1.0);
}`;

/** Laadt een foto in, hooguit 2048 px, klaar om te bewerken en te exporteren. */
async function loadPhoto(url) {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = url;
    await image.decode();

    const scale = Math.min(1, MAX_PHOTO_SIZE / Math.max(image.naturalWidth, image.naturalHeight));
    return drawScaled(image, image.naturalWidth * scale, image.naturalHeight * scale);
}

export function drawScaled(source, width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const context = canvas.getContext('2d', {willReadFrequently: canvas.width < 100});
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
}

/** Sterk verkleinde foto: het licht op de muur zonder stenen en voegen. */
function createSoftPhoto(photo) {
    let canvas = photo;
    while (canvas.width > 56) {
        canvas = drawScaled(canvas, canvas.width / 2, canvas.height / 2);
    }
    return canvas;
}

function getAverageLuminance(canvas) {
    const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
        sum += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    }
    return sum / (data.length / 4) / 255;
}

/**
 * Bouwt één blok op met dezelfde maten als CanvasContent en useTextStyles
 * op desktop: titel 48 px, dichter 24 px en de regels in `fontSize`.
 */
function buildBlock(poem, block, fontFamily, layout, resolution) {
    const {fontSize, letterSpacing, textAlign, fontWeight, fontStyle} = layout;
    const container = new Container();

    const add = (text, index, style) => {
        const node = new Text({
            text,
            style: {fontFamily, fill: '#ffffff', padding: 30, ...style},
            resolution,
        });
        node.anchor.set(ANCHOR[textAlign] ?? 0.5, 0);
        node.y = getLineY(index, poem, layout);
        container.addChild(node);
    };

    block.forEach((index) => {
        if (index === TITLE_INDEX) add(poem.title, index, {fontSize: 48, fontWeight: 'bold'});
        else if (index === AUTHOR_INDEX) add(poem.author, index, {fontSize: 24, fontStyle: 'italic'});
        else add(poem.lines[index], index, {
            fontSize, letterSpacing, fontWeight, fontStyle, lineHeight: fontSize + 12,
        });
    });
    return container;
}

function measure(container) {
    const {x, y, width, height} = container.getLocalBounds();
    return {
        x: x - BOX_MARGIN,
        y: y - BOX_MARGIN,
        width: width + BOX_MARGIN * 2,
        height: height + BOX_MARGIN * 2,
    };
}

/**
 * Tekent foto en gedicht als één beeld. Voorvertoning en export gebruiken
 * dezelfde shader, dus wat je ziet is wat je deelt.
 */
export async function createWallPaintRenderer(canvas) {
    const renderer = await autoDetectRenderer({
        canvas,
        preference: 'webgl',
        width: 2,
        height: 2,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        backgroundAlpha: 0,
    });

    const shader = new Shader({
        glProgram: GlProgram.from({vertex: VERTEX, fragment: FRAGMENT, name: 'muurverf'}),
        resources: {
            uWall: Texture.EMPTY.source,
            uSoft: Texture.EMPTY.source,
            ...Object.fromEntries(BLOCKS.map((i) => [`uText${i}`, Texture.EMPTY.source])),
            paint: {
                ...Object.fromEntries(BLOCKS.flatMap((i) => [
                    [`uToText${i}`, {value: new Float32Array(OFF_WALL), type: 'mat3x3<f32>'}],
                    [`uBox${i}`, {value: new Float32Array([1, 1]), type: 'vec2<f32>'}],
                ])),
                uStep: {value: new Float32Array([0, 0]), type: 'vec2<f32>'},
                uPaint: {value: new Float32Array([1, 1, 1]), type: 'vec3<f32>'},
                uCover: {value: 1, type: 'f32'},
                uWear: {value: 0, type: 'f32'},
                uChalk: {value: 0, type: 'f32'},
            },
        },
    });
    const {uniforms} = shader.resources.paint;

    const mesh = new Mesh({
        geometry: new MeshGeometry({
            positions: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
            uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
            indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
        }),
        shader,
    });
    const stage = new Container();
    stage.addChild(mesh);

    let photoTexture = null;
    let softTexture = null;
    let textTextures = [];
    let photoSize = null;
    let frame = 0;
    let destroyed = false;

    const draw = () => {
        frame = 0;
        if (destroyed || !photoTexture) return;
        mesh.scale.set(renderer.screen.width, renderer.screen.height);
        renderer.render({container: stage});
    };
    const requestDraw = () => {
        if (!frame && !destroyed) frame = requestAnimationFrame(draw);
    };

    return {
        async setPhoto(url) {
            const photo = await loadPhoto(url);
            if (destroyed) return null;

            const soft = createSoftPhoto(photo);
            const previous = [photoTexture, softTexture];
            photoTexture = Texture.from({resource: photo, autoGenerateMipmaps: true}, true);
            softTexture = Texture.from({resource: soft}, true);
            shader.resources.uWall = photoTexture.source;
            shader.resources.uSoft = softTexture.source;
            photoSize = {width: photo.width, height: photo.height};
            uniforms.uStep = new Float32Array([1 / 700, photo.width / photo.height / 700]);
            previous.forEach((texture) => texture?.destroy(true));
            requestDraw();
            return {...photoSize, luminance: getAverageLuminance(soft)};
        },

        /** Tekent elk blok en geeft de tekstvakken terug, in de eenheden van het gedicht. */
        setPoem(poem, blocks, fontFamily, layout) {
            // Maten van voor het laden van het lettertype kloppen niet meer
            CanvasTextMetrics.clearMetrics();
            const previous = textTextures;

            const drawn = blocks.map((block) => {
                const draft = buildBlock(poem, block, fontFamily, layout, 1);
                const box = measure(draft);
                draft.destroy({children: true});

                const scale = Math.min(MAX_TEXT_SIZE / box.width, MAX_TEXT_SIZE / box.height, 4);
                const container = buildBlock(poem, block, fontFamily, layout, scale);
                const texture = RenderTexture.create({
                    width: Math.ceil(box.width * scale),
                    height: Math.ceil(box.height * scale),
                    autoGenerateMipmaps: true,
                });
                renderer.render({
                    container,
                    target: texture,
                    clear: true,
                    transform: new Matrix(scale, 0, 0, scale, -box.x * scale, -box.y * scale),
                });
                texture.source.updateMipmaps();
                container.destroy({children: true});
                return {box, texture};
            });

            textTextures = drawn.map(({texture}) => texture);
            BLOCKS.forEach((i) => {
                const {box, texture} = drawn[i] ?? {};
                shader.resources[`uText${i}`] = (texture ?? Texture.EMPTY).source;
                uniforms[`uBox${i}`] = new Float32Array(box ? [box.width, box.height] : [1, 1]);
                if (!box) uniforms[`uToText${i}`] = new Float32Array(OFF_WALL);
            });
            previous.forEach((texture) => texture.destroy(true));
            requestDraw();
            return drawn.map(({box}) => box);
        },

        /** Vier hoeken op de foto per blok, in de volgorde van setPoem. */
        setBlockCorners(blockCorners) {
            blockCorners.forEach((corners, i) => {
                const m = invert(squareToQuad(corners));
                // GLSL leest matrices kolom voor kolom
                uniforms[`uToText${i}`] = new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
            });
            requestDraw();
        },

        setPaint(color, paint) {
            const {cover, wear, chalk} = PAINTS[paint] ?? PAINTS.vers;
            uniforms.uPaint = new Float32Array(new Color(color).toRgbArray());
            uniforms.uCover = cover;
            uniforms.uWear = wear;
            uniforms.uChalk = chalk;
            requestDraw();
        },

        resize(width, height) {
            renderer.resize(width, height);
            // Direct tekenen: een leeggemaakt canvas knippert anders één beeldje
            draw();
        },

        /** De foto op volle grootte, met het gedicht erop, als JPEG. */
        async export() {
            mesh.scale.set(photoSize.width, photoSize.height);
            const output = renderer.extract.canvas({
                target: stage,
                frame: new Rectangle(0, 0, photoSize.width, photoSize.height),
                resolution: 1,
            });
            requestDraw();
            return new Promise((resolve, reject) => {
                output.toBlob(
                    (blob) => (blob ? resolve(blob) : reject(new Error('Geen afbeelding'))),
                    'image/jpeg',
                    0.92
                );
            });
        },

        destroy() {
            destroyed = true;
            cancelAnimationFrame(frame);
            [photoTexture, softTexture, ...textTextures].forEach((texture) => texture?.destroy(true));
            stage.destroy({children: true});
            renderer.destroy();
        },
    };
}
