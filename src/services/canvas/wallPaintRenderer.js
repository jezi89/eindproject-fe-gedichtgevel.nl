import {
    autoDetectRenderer,
    CanvasTextMetrics,
    Color,
    Container,
    fontStringFromTextStyle,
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

const MAX_PHOTO_SIZE = 2048;
const MAX_TEXT_SIZE = 2048;
const TILE = 2048; // groter kan niet elke videokaart in één keer
const BOX_MARGIN = 10; // ruimte voor krullen en staartletters
const ANCHOR = {left: 0, center: 0.5, right: 1};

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
uniform sampler2D uText;
uniform mat3 uToText;
uniform vec2 uBox;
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

void main() {
    vec3 wall = texture(uWall, vUV).rgb;
    vec2 slope = vec2(wallAt(vec2(uStep.x, 0.0)) - wallAt(vec2(-uStep.x, 0.0)),
                      wallAt(vec2(0.0, uStep.y)) - wallAt(vec2(0.0, -uStep.y)));

    vec3 t = uToText * vec3(vUV + slope * uStep * 3.0, 1.0);
    vec2 uv = t.xy / t.z;
    vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    float mask = texture(uText, uv).a * inside.x * inside.y * step(0.0, t.z);

    vec3 soft = texture(uSoft, vUV).rgb;
    float around = max(luma(soft), 0.05);
    float relief = luma(wall) / around;
    float light = clamp(0.72 + around * 0.75, 0.75, 1.2);
    float shade = mix(1.0, clamp(relief, 0.3, 1.3), 0.38) * light;

    vec2 q = uv * uBox;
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
export async function loadPhoto(url, maxSize = MAX_PHOTO_SIZE) {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = url;
    await image.decode();

    const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
    return drawScaled(image, image.naturalWidth * scale, image.naturalHeight * scale);
}

export const toJpeg = (canvas, quality = 0.92) => new Promise((resolve, reject) => {
    canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Geen afbeelding'))),
        'image/jpeg',
        quality
    );
});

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
 * Bouwt het gedicht op met dezelfde maten als CanvasContent en useTextStyles
 * op desktop: titel 48 px, dichter 24 px, daaronder de regels. Met
 * `authorBelow` staat de dichter kleiner onder het gedicht, zoals op een poster.
 */
function buildPoem(poem, fontFamily, layout, resolution) {
    const {fontSize, lineHeight, letterSpacing, textAlign, fontWeight, fontStyle, authorBelow} = layout;
    const belowTitle = fontSize * 1.5 + 20;
    const poemY = authorBelow ? belowTitle : belowTitle + fontSize * 0.75 + 20;
    const authorY = authorBelow ? poemY + poem.lines.length * lineHeight + fontSize * 0.5 : belowTitle;
    const container = new Container();

    const add = (role, text, y, style) => {
        if (!text) return; // een gedicht zonder titel laat geen gat achter
        const node = new Text({
            text,
            style: {fontFamily, fill: '#ffffff', padding: 30, ...style},
            resolution,
        });
        node.anchor.set(ANCHOR[textAlign] ?? 0.5, 0);
        node.y = y;
        node.label = role;
        container.addChild(node);
    };

    add('title', poem.title, 0, {fontSize: 48, fontWeight: 'bold'});
    add('author', poem.author, authorY, {fontSize: authorBelow ? 16 : 24, fontStyle: 'italic'});
    poem.lines.forEach((line, index) => add('line', line, poemY + index * lineHeight, {
        fontSize, letterSpacing, fontWeight, fontStyle, lineHeight: fontSize + 12,
    }));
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

/** Plek van elke regel in de eenheden van het gedicht: wat een schilder nodig heeft. */
function measureLines(container) {
    const context = document.createElement('canvas').getContext('2d');
    return container.children.map((node) => {
        const {width, lineHeight, fontProperties} = CanvasTextMetrics.measureText(node.text, node.style);
        context.font = fontStringFromTextStyle(node.style);
        return {
            role: node.label,
            text: node.text,
            left: node.x - node.anchor.x * width,
            width,
            capHeight: context.measureText('H').actualBoundingBoxAscent,
            // Zelfde berekening als waarmee Pixi de tekst neerzet
            baseline: node.y + Math.max(0, (lineHeight - fontProperties.fontSize) / 2) + fontProperties.ascent,
        };
    });
}

/**
 * Tekent foto en gedicht als één beeld. Voorvertoning en export gebruiken
 * dezelfde shader, dus wat je ziet is wat je deelt.
 */
export async function createWallPaintRenderer(canvas, {maxText = MAX_TEXT_SIZE} = {}) {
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
            uText: Texture.EMPTY.source,
            paint: {
                uToText: {value: new Matrix().toArray(true), type: 'mat3x3<f32>'},
                uBox: {value: new Float32Array([1, 1]), type: 'vec2<f32>'},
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
    let textTexture = null;
    let photoSize = null;
    let lines = [];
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
        /** Neemt een adres, of een canvas dat al op maat is. */
        async setPhoto(source) {
            const photo = typeof source === 'string' ? await loadPhoto(source) : source;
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

        /** Geeft het tekstvak terug, in de eenheden van het gedicht. */
        setPoem(poem, fontFamily, layout) {
            // Maten van voor het laden van het lettertype kloppen niet meer
            CanvasTextMetrics.clearMetrics();
            const draft = buildPoem(poem, fontFamily, layout, 1);
            const box = measure(draft);
            lines = measureLines(draft);
            draft.destroy({children: true});

            const scale = Math.min(maxText / box.width, maxText / box.height, maxText / 512);
            const container = buildPoem(poem, fontFamily, layout, scale);
            const next = RenderTexture.create({
                width: Math.ceil(box.width * scale),
                height: Math.ceil(box.height * scale),
                autoGenerateMipmaps: true,
            });
            renderer.render({
                container,
                target: next,
                clear: true,
                transform: new Matrix(scale, 0, 0, scale, -box.x * scale, -box.y * scale),
            });
            next.source.updateMipmaps();
            container.destroy({children: true});

            shader.resources.uText = next.source;
            uniforms.uBox = new Float32Array([box.width, box.height]);
            textTexture?.destroy(true);
            textTexture = next;
            requestDraw();
            return box;
        },

        /** Regels van het laatst gezette gedicht, zie measureLines. */
        getLines: () => lines,

        setCorners(corners) {
            const m = invert(squareToQuad(corners));
            // GLSL leest matrices kolom voor kolom
            uniforms.uToText = new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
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

        /** Foto met gedicht op een maat naar keuze, in stukken getekend. */
        toCanvas({width, height} = photoSize) {
            const output = document.createElement('canvas');
            output.width = width;
            output.height = height;
            const context = output.getContext('2d');
            mesh.scale.set(width, height);
            for (let top = 0; top < height; top += TILE) {
                for (let left = 0; left < width; left += TILE) {
                    const tile = new Rectangle(left, top, Math.min(TILE, width - left), Math.min(TILE, height - top));
                    context.drawImage(renderer.extract.canvas({target: stage, frame: tile, resolution: 1}), left, top);
                }
            }
            requestDraw();
            return output;
        },

        /** De foto op volle grootte, met het gedicht erop, als JPEG. */
        export() {
            return toJpeg(this.toCanvas());
        },

        destroy() {
            destroyed = true;
            cancelAnimationFrame(frame);
            [photoTexture, softTexture, textTexture].forEach((texture) => texture?.destroy(true));
            stage.destroy({children: true});
            renderer.destroy();
        },
    };
}
