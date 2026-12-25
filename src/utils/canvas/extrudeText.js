/**
 * Maakt van letteromtrekken een ruimtelijke vorm: voorkant, afgeschuinde rand
 * en zijkant. Alleen rekenwerk, dus los te testen van het 3D-pakket.
 *
 * Assen: x naar rechts, y omhoog, z van de muur af.
 */
import earcut from 'earcut';

const CURVE_STEPS = 8;
const SMOOTH_ANGLE = Math.cos((38 * Math.PI) / 180);

const quadratic = (a, b, c, t) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c;
const cubic = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;

/** Zet de tekenopdrachten van een letter om in gesloten lijnen van punten. */
export function flattenPath(commands, steps = CURVE_STEPS) {
    const contours = [];
    let points = [];
    const last = () => points.at(-1);
    const close = () => {
        const [first] = points;
        // Het sluitpunt valt vaak samen met het begin; dubbel geeft een rand zonder richting
        while (points.length > 1 && Math.hypot(last().x - first.x, last().y - first.y) < 1e-6) points.pop();
        if (points.length > 2) contours.push(points);
        points = [];
    };
    const push = (x, y) => {
        const p = last();
        if (!p || Math.hypot(p.x - x, p.y - y) > 1e-6) points.push({x, y});
    };
    for (const {command, args} of commands) {
        if (command === 'moveTo') {
            close();
            push(...args);
        } else if (command === 'lineTo') {
            push(...args);
        } else if (command === 'quadraticCurveTo') {
            const p = last();
            for (let i = 1; i <= steps; i++) {
                push(quadratic(p.x, args[0], args[2], i / steps), quadratic(p.y, args[1], args[3], i / steps));
            }
        } else if (command === 'bezierCurveTo') {
            const p = last();
            for (let i = 1; i <= steps; i++) {
                push(cubic(p.x, args[0], args[2], args[4], i / steps), cubic(p.y, args[1], args[3], args[5], i / steps));
            }
        } else if (command === 'closePath') {
            close();
        }
    }
    close();
    return contours;
}

export const signedArea = (points) => points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length];
    return sum + (p.x * q.y - q.x * p.y) / 2;
}, 0);

const isInside = (point, polygon) => polygon.reduce((inside, a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    const crosses = (a.y > point.y) !== (b.y > point.y)
        && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
    return crosses ? !inside : inside;
}, false);

/**
 * Groepeert lijnen tot vormen met gaten, zoals de o en de b. In een lettertype
 * lopen gaten andersom dan buitenranden. Daar gaan we op af, en niet op wat
 * binnen wat ligt: letters als de w bestaan soms uit delen die elkaar overlappen.
 *
 * Buitenranden lopen in het resultaat tegen de klok in, gaten met de klok mee.
 */
export function groupShapes(contours) {
    const sorted = [...contours].sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)));
    if (!sorted.length) return [];
    const outerSign = Math.sign(signedArea(sorted[0]));
    const shapes = [];
    for (const contour of sorted) {
        const isHole = Math.sign(signedArea(contour)) !== outerSign;
        const points = outerSign > 0 ? contour : [...contour].reverse();
        // Van groot naar klein, dus vooraan staat de krapste vorm eromheen
        if (isHole) shapes.find(({outer}) => isInside(contour[0], outer))?.holes.push(points);
        else shapes.unshift({outer: points, holes: []});
    }
    return shapes;
}

const normalize = (x, y) => {
    const length = Math.hypot(x, y) || 1;
    return {x: x / length, y: y / length};
};

/** Per lijnstuk de richting naar buiten; de vorm ligt links van de lijn. */
function outward(points) {
    return points.map((p, i) => {
        const q = points[(i + 1) % points.length];
        return normalize(q.y - p.y, p.x - q.x);
    });
}

/**
 * @param {Array<{outer, holes}>} shapes - uit groupShapes
 * @param {{depth: number, bevel: number, base?: number, grain?: number}} size - dikte, afschuining,
 *   afstand tot de muur en de maat van één herhaling van het materiaal
 */
export function extrudeShapes(shapes, {depth, bevel, base = 0, grain = 1}) {
    const positions = [];
    const uvs = [];
    const normals = [];
    const indices = [];
    const add = (x, y, z, nx, ny, nz) => {
        positions.push(x, y, z);
        normals.push(nx, ny, nz);
        // De zijkant pakt een andere strook van het materiaal dan de voorkant
        uvs.push((x + z) / grain, (y + z) / grain);
        return positions.length / 3 - 1;
    };
    const top = base + depth;

    for (const {outer, holes} of shapes) {
        const rings = [outer, ...holes];
        const flat = [];
        const holeStarts = [];
        const faceIndex = [];

        for (const [r, ring] of rings.entries()) {
            const out = outward(ring);
            const count = ring.length;
            if (r > 0) holeStarts.push(flat.length / 2);
            // De voorkant is precies de letter; de afschuining loopt van daar naar buiten.
            // Andersom kan niet: dan valt een krappe ronding over zichzelf heen.
            const outset = ring.map((p, i) => {
                const a = out[(i - 1 + count) % count];
                const b = out[i];
                const middle = normalize(a.x + b.x, a.y + b.y);
                const reach = Math.min(bevel / Math.max(middle.x * b.x + middle.y * b.y, 0.35), bevel * 2);
                return {x: p.x + middle.x * reach, y: p.y + middle.y * reach};
            });
            ring.forEach((p) => {
                flat.push(p.x, p.y);
                faceIndex.push(add(p.x, p.y, top, 0, 0, 1));
            });

            // Ronde stukken krijgen een vloeiende zijkant, hoeken blijven scherp
            const smooth = (i, j) => (out[i].x * out[j].x + out[i].y * out[j].y > SMOOTH_ANGLE
                ? normalize(out[i].x + out[j].x, out[i].y + out[j].y) : out[i]);
            for (let i = 0; i < count; i++) {
                const j = (i + 1) % count;
                const n0 = smooth(i, (i - 1 + count) % count);
                const n1 = smooth(i, j);
                const [p, q, low, next] = [ring[i], ring[j], outset[i], outset[j]];
                const wall = [
                    add(low.x, low.y, base, n0.x, n0.y, 0), add(next.x, next.y, base, n1.x, n1.y, 0),
                    add(next.x, next.y, top - bevel, n1.x, n1.y, 0), add(low.x, low.y, top - bevel, n0.x, n0.y, 0),
                ];
                const s = Math.SQRT1_2;
                const edge = [
                    add(low.x, low.y, top - bevel, n0.x * s, n0.y * s, s), add(next.x, next.y, top - bevel, n1.x * s, n1.y * s, s),
                    add(q.x, q.y, top, n1.x * s, n1.y * s, s), add(p.x, p.y, top, n0.x * s, n0.y * s, s),
                ];
                for (const [a, b, c, d] of [wall, edge]) indices.push(a, b, c, a, c, d);
            }
        }

        const triangles = earcut(flat, holeStarts);
        for (let i = 0; i < triangles.length; i += 3) {
            const [a, b, c] = [triangles[i], triangles[i + 1], triangles[i + 2]];
            const area = (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1])
                - (flat[c * 2] - flat[a * 2]) * (flat[b * 2 + 1] - flat[a * 2 + 1]);
            // Pixi 3D tekent alleen driehoeken die tegen de klok in lopen
            indices.push(faceIndex[a], ...(area > 0 ? [faceIndex[b], faceIndex[c]] : [faceIndex[c], faceIndex[b]]));
        }
    }
    return {
        positions: new Float32Array(positions),
        normals: new Float32Array(normals),
        uvs: new Float32Array(uvs),
        indices: new Uint32Array(indices),
    };
}
