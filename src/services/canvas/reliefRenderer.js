/**
 * Ruimtelijke letters op een foto, met Pixi 3D (open bèta).
 *
 * De stand van de camera volgt uit de vier hoeken van het gedicht. Daardoor
 * valt de schaduw schuin over de muur zoals op de foto. De muur zelf blijft de
 * foto: het licht is zo afgesteld dat hij zonder schaduw niet verandert.
 */
import {Container3D, DirectionalLight, Geometry3D, Material3D, Mesh3D, View3D} from '@pixi/3d';
import * as fontkit from '@cantoo/fontkit';
import {autoDetectRenderer, Container, Sprite, Texture} from 'pixi.js';
import {LIGHTS, RELIEF_FONTS, RELIEF_MATERIALS} from '@/data/canvas/relief.js';
import {extrudeShapes, flattenPath, groupShapes} from '@/utils/canvas/extrudeText.js';
import {getWallPose} from '@/utils/canvas/wallMeasure.js';
import {createReliefTexture} from './reliefTexture.js';

const WALL_GRID = 48;
const TILE = 2048;
// Licht van alle kanten, in lineaire waarden. De zon vult het aan, zie balanceLight
const SKY = [0.50, 0.56, 0.66];
const GROUND = [0.27, 0.24, 0.20];

const fontCache = new Map();

async function loadFont(name) {
    if (!fontCache.has(name)) {
        fontCache.set(name, fetch(RELIEF_FONTS[name]).then(async (response) => {
            if (!response.ok) throw new Error(`Lettertype ${name} ontbreekt`);
            return fontkit.create(new Uint8Array(await response.arrayBuffer()));
        }));
        fontCache.get(name).catch(() => fontCache.delete(name));
    }
    return fontCache.get(name);
}

const toDisplay = (value) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);
const toColor = (rgb) => rgb.map((value) => toDisplay(Math.min(Math.max(value, 0), 1)));

/**
 * Verdeelt het licht zo dat hemel en zon op de muur samen precies 1 zijn. Dan
 * blijft de foto waar geen schaduw valt tot op de kleur nauwkeurig gelijk.
 */
function balanceLight(pose, direction) {
    const {x, y, z, w} = pose.quaternion;
    const upward = 0.5 + (y * z - w * x); // hoeveel hemel de muur ziet, tussen 0 en 1
    const sun = SKY.map((sky, i) => 1 - (GROUND[i] + (sky - GROUND[i]) * upward));
    const brightest = Math.max(...sun);
    const cosine = direction.z / Math.hypot(direction.x, direction.y, direction.z);
    return {
        environment: {skyColor: toColor(SKY), groundColor: toColor(GROUND), intensity: 1},
        sun: {color: toColor(sun.map((value) => value / brightest)), intensity: (brightest * Math.PI) / cosine},
    };
}

/** Een teken dat het lettertype niet kent, wordt een leeg hokje. Dat drukken we niet. */
class MissingLetterError extends Error {
    name = 'MissingLetterError'; // de naam overleeft het los laden van dit bestand
}

/** Omtrekken per regel, in eenheden van de muur (hoogte van het tekstvak is 1). */
function layoutLines({font, lines, box, aspect}) {
    return lines.filter(({text}) => text.trim()).map(({text, left, width, baseline, capHeight}) => {
        const contours = [];
        const run = font.layout(text);
        const missing = run.glyphs.find((glyph) => glyph.id === 0);
        if (missing) {
            throw new MissingLetterError(
                `Dit lettertype kent het teken ${String.fromCodePoint(...missing.codePoints)} niet. Kies een ander lettertype of een ander teken.`
            );
        }
        const scaleX = ((width / run.advanceWidth) * aspect) / box.width;
        const scaleY = (width / run.advanceWidth) / box.height;
        let pen = 0;
        run.glyphs.forEach((glyph, i) => {
            const {xOffset, yOffset, xAdvance} = run.positions[i];
            const x0 = ((left - box.x) / box.width) * aspect;
            const y0 = (baseline - box.y) / box.height;
            for (const contour of flattenPath(glyph.path.commands)) {
                contours.push(contour.map((p) => ({
                    x: x0 + (pen + xOffset + p.x) * scaleX,
                    y: -y0 + (yOffset + p.y) * scaleY,
                })));
            }
            pen += xAdvance;
        });
        return {shapes: groupShapes(contours), capHeight: capHeight / box.height};
    });
}

/** Vlak op de muur dat de foto toont, zodat er schaduw op kan vallen. */
function createWallPatch({toPhoto, from, to}) {
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let row = 0; row <= WALL_GRID; row++) {
        for (let column = 0; column <= WALL_GRID; column++) {
            const x = from.x + ((to.x - from.x) * column) / WALL_GRID;
            const y = from.y + ((to.y - from.y) * row) / WALL_GRID;
            const p = toPhoto({x, y});
            positions.push(x, -y, 0);
            uvs.push(p.x, p.y);
            if (row === WALL_GRID || column === WALL_GRID) continue;
            const a = row * (WALL_GRID + 1) + column;
            const b = a + WALL_GRID + 1;
            indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    const normals = new Float32Array(positions.length);
    for (let i = 2; i < normals.length; i += 3) normals[i] = 1;
    return new Geometry3D({
        positions: new Float32Array(positions), normals, uvs: new Float32Array(uvs), indices: new Uint32Array(indices),
    });
}

function drawTiles({renderer, stage, view, background, size, focal}) {
    const output = document.createElement('canvas');
    output.width = size.width;
    output.height = size.height;
    const context = output.getContext('2d');
    background.setSize(size.width, size.height);
    for (let top = 0; top < size.height; top += TILE) {
        for (let left = 0; left < size.width; left += TILE) {
            const width = Math.min(TILE, size.width - left);
            const height = Math.min(TILE, size.height - top);
            renderer.resize(width, height);
            view.setSize(width, height);
            background.position.set(-left, -top);
            // Elke tegel is een uitsnede van dezelfde camera, dus het perspectief loopt door
            view.camera.fov = (2 * Math.atan(height / 2 / focal) * 180) / Math.PI;
            view.camera.viewOffset.set(
                (size.width / 2 - left - width / 2) / width,
                (size.height / 2 - top - height / 2) / height
            );
            renderer.render({container: stage});
            context.drawImage(renderer.canvas, left, top);
        }
    }
    return output;
}

/** Het licht komt uit de foto, dus een gedraaid gedicht draait het niet mee. */
function turnLight({x, y, z}, turn) {
    return {x: x * Math.cos(turn) - y * Math.sin(turn), y: x * Math.sin(turn) + y * Math.cos(turn), z};
}

/**
 * Eén tekenaar voor voorbeeld en printbestand: die twee kunnen dus niet
 * verschillen. Groot werk gaat in tegels, zodat een poster niet stukloopt op
 * de grens van de videokaart.
 */
export async function createReliefRenderer() {
    const renderer = await autoDetectRenderer({
        preference: 'webgl', width: 2, height: 2, resolution: 1, antialias: true, backgroundAlpha: 0,
        preserveDrawingBuffer: true,
    });
    let photoTexture = null;
    let photoImage = null;

    const usePhoto = (image) => {
        if (image !== photoImage) {
            photoTexture?.destroy(true);
            photoTexture = Texture.from({resource: image, autoGenerateMipmaps: true}, true);
            photoImage = image;
        }
        return photoTexture;
    };

    return {
        /**
         * @param {{image: CanvasImageSource, width: number, height: number, focal35?: number}} photo
         * @param {{width: number, height: number}} size - maat van het resultaat in pixels
         * @returns {Promise<HTMLCanvasElement>}
         */
        async render({photo, corners, box, lines, fontName, material, light, size}) {
            const font = await loadFont(fontName);
            const pose = getWallPose(corners, {...size, focal35: photo.focal35});
            const {depth, gap, bevel, metallic, roughness, ...look} = RELIEF_MATERIALS[material];
            const direction = turnLight((LIGHTS[light] ?? LIGHTS.links).direction, pose.turn);
            const balance = balanceLight(pose, direction);
            const capHeight = Math.max(...lines.map((line) => line.capHeight)) / box.height;

            const texture = usePhoto(photo.image);
            const surface = createReliefTexture(look);
            const view = new View3D({
                width: 2, height: 2, shadowQuality: 'ultra', shadowFilter: 'pcf-high', environment: balance.environment,
            });
            const stage = new Container();
            const background = new Sprite(texture);
            stage.addChild(background, view);

            try {
                const {position, quaternion} = pose;
                const wall = new Container3D();
                wall.position.set(position.x, position.y, position.z);
                wall.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
                view.root.addChild(wall);

                const material3d = new Material3D({baseColorTexture: surface, metallic, roughness});
                // Dikte volgt de regel: de naam van de dichter is kleiner en dus ook dunner
                layoutLines({font, lines, box, aspect: pose.aspect}).forEach((line) => {
                    const geometry = new Geometry3D(extrudeShapes(line.shapes, {
                        depth: line.capHeight * depth, bevel: line.capHeight * bevel, base: line.capHeight * gap,
                        grain: capHeight * 9,
                    }));
                    wall.addChild(new Mesh3D({geometry, material: material3d, receiveShadow: true}));
                });
                const margin = capHeight * 4;
                wall.addChild(new Mesh3D({
                    geometry: createWallPatch({
                        toPhoto: pose.toPhoto, from: {x: -margin, y: -margin}, to: {x: pose.aspect + margin, y: 1 + margin},
                    }),
                    material: new Material3D({baseColorTexture: texture, roughness: 1, metallic: 0, specular: {factor: 0}}),
                    castShadow: false,
                }));

                const sun = new DirectionalLight({...balance.sun, castShadow: true});
                wall.addChild(sun);
                sun.position.set(direction.x, direction.y, direction.z);
                sun.lookAt(wall.toGlobal({x: 0, y: 0, z: 0}));

                view.camera.near = pose.distance / 20;
                view.camera.far = pose.distance * 20;
                return drawTiles({renderer, stage, view, background, size, focal: pose.focal});
            } finally {
                stage.destroy({children: true});
                surface.destroy(true);
            }
        },

        destroy() {
            photoTexture?.destroy(true);
            renderer.destroy();
        },
    };
}
