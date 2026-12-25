import {describe, expect, it} from 'vitest';
import {extrudeShapes, flattenPath, groupShapes, signedArea} from '../canvas/extrudeText.js';

const square = (x, y, size) => [{x, y}, {x: x + size, y}, {x: x + size, y: y + size}, {x, y: y + size}];
const hole = (x, y, size) => square(x, y, size).reverse();

describe('letters uit omtrekken', () => {
    it('maakt van tekenopdrachten een gesloten lijn zonder dubbel eindpunt', () => {
        const [contour] = flattenPath([
            {command: 'moveTo', args: [0, 0]},
            {command: 'lineTo', args: [1, 0]},
            {command: 'quadraticCurveTo', args: [1, 1, 0, 1]},
            {command: 'lineTo', args: [0, 0]},
            {command: 'closePath', args: []},
        ], 4);
        expect(contour).toHaveLength(6);
        expect(contour.at(-1)).toEqual({x: 0, y: 1});
    });

    it('herkent het gat in een o, en een los eiland daarin', () => {
        const shapes = groupShapes([square(4, 4, 2), square(0, 0, 10), hole(2, 2, 6)]);
        expect(shapes).toHaveLength(2);
        const ring = shapes.find(({holes}) => holes.length);
        expect(signedArea(ring.outer)).toBeGreaterThan(0);
        expect(signedArea(ring.holes[0])).toBeLessThan(0);
    });

    it('leest een lettertype dat andersom tekent', () => {
        const [shape] = groupShapes([hole(0, 0, 10), square(3, 3, 4)]);
        expect(signedArea(shape.outer)).toBeCloseTo(100);
        expect(signedArea(shape.holes[0])).toBeCloseTo(-16);
    });

    it('maakt van overlappende delen geen gat', () => {
        const shapes = groupShapes([square(0, 0, 10), square(5, 5, 8)]);
        expect(shapes).toHaveLength(2);
        expect(shapes.every(({holes}) => holes.length === 0)).toBe(true);
    });

    it('laat een smalle letter niet dichtlopen: de voorkant is precies de omtrek', () => {
        // Een V met een punt die smaller is dan de afschuining
        const v = [{x: 0, y: 10}, {x: 4.9, y: 0}, {x: 5.1, y: 0}, {x: 10, y: 10}, {x: 8, y: 10}, {x: 5.05, y: 3}, {x: 4.95, y: 3}, {x: 2, y: 10}];
        const {positions, normals, indices} = extrudeShapes(groupShapes([v]), {depth: 1, bevel: 0.3});
        let front = 0;
        for (let i = 0; i < indices.length; i += 3) {
            const [a, b, c] = [0, 1, 2].map((k) => indices[i + k] * 3);
            if (normals[a + 2] !== 1) continue;
            front += ((positions[b] - positions[a]) * (positions[c + 1] - positions[a + 1])
                - (positions[c] - positions[a]) * (positions[b + 1] - positions[a + 1])) / 2;
        }
        expect(front).toBeCloseTo(signedArea(v), 4);
    });

    it('geeft een vorm met de goede dikte, met alle vlakken naar buiten', () => {
        const {positions, normals, indices} = extrudeShapes(groupShapes([square(0, 0, 10), hole(3, 3, 4)]), {
            depth: 2, bevel: 0.2, base: 1,
        });
        const heights = positions.filter((_, i) => i % 3 === 2);
        expect(Math.min(...heights)).toBeCloseTo(1);
        expect(Math.max(...heights)).toBeCloseTo(3);

        const at = (list, i) => [0, 1, 2].map((axis) => list[i * 3 + axis]);
        for (let i = 0; i < indices.length; i += 3) {
            const [a, b, c] = [0, 1, 2].map((k) => at(positions, indices[i + k]));
            const [u, v] = [b.map((value, k) => value - a[k]), c.map((value, k) => value - a[k])];
            const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            const normal = at(normals, indices[i]);
            expect(face[0] * normal[0] + face[1] * normal[1] + face[2] * normal[2]).toBeGreaterThan(0);
        }
    });
});
