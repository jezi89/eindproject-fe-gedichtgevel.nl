import {describe, expect, it} from 'vitest';
import {
    boxCorners, createProjector, createUnprojector, getDefaultCorners, invert, isConvex, project, reframe, refit,
    squareToQuad, toPixels, toSimilarity, transformByFingers,
} from '../canvas/photoPlacement.js';

const box = {x: -150, y: -10, width: 300, height: 200};
const slanted = [{x: 10, y: 20}, {x: 210, y: 50}, {x: 190, y: 160}, {x: 5, y: 180}];

const expectPoint = (actual, expected) => {
    expect(actual.x).toBeCloseTo(expected.x, 6);
    expect(actual.y).toBeCloseTo(expected.y, 6);
};

describe('photoPlacement', () => {
    it('legt de hoeken van het tekstvak precies op de vierhoek', () => {
        const toPhoto = createProjector(box, slanted);
        boxCorners(box).forEach((corner, i) => expectPoint(toPhoto(corner), slanted[i]));
    });

    it('keert de projectie om', () => {
        const matrix = squareToQuad(slanted);
        const point = {x: 0.3, y: 0.8};
        expectPoint(project(invert(matrix), project(matrix, point)), point);
    });

    it('herkent verschuiven, schalen en draaien, en vindt dezelfde plek terug', () => {
        const turned = transformByFingers(
            boxCorners(box),
            [{x: 0, y: 0}, {x: 100, y: 0}],
            [{x: 40, y: 60}, {x: 40 + 150 * Math.cos(0.4), y: 60 + 150 * Math.sin(0.4)}]
        );
        const result = toSimilarity(box, turned);
        expect(result.scale).toBeCloseTo(1.5, 6);
        expect(result.rotation).toBeCloseTo(0.4, 6);
        expectPoint(result, {x: 40, y: 60}); // de oorsprong van het gedicht
    });

    it('ziet perspectief niet aan voor draaien', () => {
        expect(toSimilarity(box, slanted)).toBeNull();
    });

    it('houdt de verhouding van het gedicht op een liggende en staande foto', () => {
        [{width: 2000, height: 1000}, {width: 900, height: 1600}].forEach((photo) => {
            const corners = toPixels(getDefaultCorners(box, photo), photo);
            const ratio = (corners[1].x - corners[0].x) / (corners[3].y - corners[0].y);
            expect(ratio).toBeCloseTo(box.width / box.height, 6);
        });
    });

    it('weigert een vierhoek die naar binnen klapt', () => {
        expect(isConvex(slanted)).toBe(true);
        expect(isConvex([slanted[0], slanted[1], {x: 60, y: 60}, slanted[3]])).toBe(false);
    });
});

describe('andere tekst op dezelfde muur', () => {
    const photo = {width: 1000, height: 1000};
    const fractions = slanted.map((p) => ({x: p.x / 250, y: p.y / 250}));

    it('verspringt niet als alleen het tekstvak verandert', () => {
        const next = reframe({box, corners: fractions}, {x: 0, y: 0, width: 50, height: 50});
        expectPoint(next.corners[0], createProjector(box, fractions)({x: 0, y: 0}));
        const point = {x: 30, y: 10};
        expectPoint(createUnprojector(box, fractions)(createProjector(box, fractions)(point)), point);
    });

    it('past een kort fragment groter in, binnen de foto en in hetzelfde perspectief', () => {
        const next = refit({box, corners: fractions}, {x: -150, y: 0, width: 300, height: 40}, photo);
        next.corners.forEach((p) => {
            expect(p.x).toBeGreaterThan(0.07);
            expect(p.x).toBeLessThan(0.93);
        });
        expect(toSimilarity(next.box, toPixels(next.corners, photo))).toBeNull();
    });
});
