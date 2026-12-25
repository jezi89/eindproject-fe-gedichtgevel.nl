import {describe, expect, it} from 'vitest';
import {createWallPlane, getScale, getWallPose, measurePoem} from '../canvas/wallMeasure.js';

const photo = {width: 1536, height: 2048};
const focal = Math.hypot(photo.width, photo.height) * (26 / 43.27);

/** Een echte camera: muur op `distance` cm, `yaw` graden opzij en `pitch` omhoog gedraaid. */
function createCamera({distance = 500, yaw = 0, pitch = 0, zoom = 1}) {
    const [a, b] = [yaw, pitch].map((deg) => (deg * Math.PI) / 180);
    return ({x, y}) => {
        const x1 = x * Math.cos(a);
        const z1 = x * Math.sin(a);
        const y1 = y * Math.cos(b) - z1 * Math.sin(b);
        const z2 = y * Math.sin(b) + z1 * Math.cos(b) + distance;
        return {
            x: (x1 / z2 * focal * zoom + photo.width / 2) / photo.width,
            y: (y1 / z2 * focal * zoom + photo.height / 2) / photo.height,
        };
    };
}

// Een vlak van 180 bij 120 cm op de muur, en een deur van 210 cm ernaast
const wall = [{x: -60, y: -80}, {x: 120, y: -80}, {x: 120, y: 40}, {x: -60, y: 40}];
const door = [{x: -110, y: -90}, {x: -110, y: 120}];

const measureWith = (options, focal35) => {
    const shoot = createCamera(options);
    const plane = createWallPlane(wall.map(shoot), {...photo, focal35});
    const reference = {from: shoot(door[0]), to: shoot(door[1]), cm: 210};
    const scale = getScale(plane, reference, photo);
    return {width: plane.aspect * scale, height: scale};
};

describe('wallMeasure', () => {
    it.each([
        ['recht van voren', {}],
        ['35 graden van opzij', {yaw: 35}],
        ['20 graden omhoog', {pitch: 20}],
        ['schuin van opzij en omhoog', {yaw: -30, pitch: 15}],
    ])('meet het vlak exact: %s', (_, options) => {
        const {width, height} = measureWith(options);
        expect(width).toBeCloseTo(180, 4);
        expect(height).toBeCloseTo(120, 4);
    });

    it('meet ook een ingezoomde foto exact als het brandpunt bekend is', () => {
        const {width, height} = measureWith({yaw: 25, zoom: 2, distance: 900}, 52);
        expect(width).toBeCloseTo(180, 4);
        expect(height).toBeCloseTo(120, 4);
    });

    // Zoals een doorgestuurde foto zonder metadata: de hoogte klopt, want daar is
    // langs gemeten; de breedte wijkt af. Daarom noemen we maten overal indicatief.
    it('zit er zonder bekend brandpunt bij twee keer zoom hooguit 8% naast', () => {
        const {width, height} = measureWith({yaw: 25, zoom: 2, distance: 900});
        expect(Math.abs(width - 180) / 180).toBeLessThan(0.08);
        expect(Math.abs(height - 120) / 120).toBeLessThan(0.02);
    });

    it('keert foto en muur netjes om', () => {
        const shoot = createCamera({yaw: 30, pitch: 10});
        const plane = createWallPlane(wall.map(shoot), photo);
        const point = {x: 0.42, y: 0.37};
        const back = plane.toPhoto(plane.toWall(point));
        expect(back.x).toBeCloseTo(point.x, 9);
        expect(back.y).toBeCloseTo(point.y, 9);
    });

    it('rekent regels om naar centimeters', () => {
        const shoot = createCamera({yaw: 20});
        const box = {x: -100, y: 0, width: 200, height: 100}; // breed 180, hoog 120 op de muur
        const result = measurePoem({
            box,
            corners: wall.map(shoot),
            photo,
            reference: {from: shoot(door[0]), to: shoot(door[1]), cm: 210},
            lines: [
                {role: 'title', text: 'A', left: -50, width: 100, capHeight: 10, baseline: 20},
                {role: 'line', text: 'B', left: -80, width: 160, capHeight: 5, baseline: 90},
            ],
        });
        expect(result.width).toBeCloseTo(144, 4); // 160 van 200 eenheden, 0,9 cm elk
        expect(result.height).toBeCloseTo(96, 4); // van 10 tot 90, 1,2 cm elk
        expect(result.lines[0]).toMatchObject({text: 'A'});
        expect(result.lines[0].left).toBeCloseTo(27, 4);
        expect(result.lines[0].baseline).toBeCloseTo(12, 4);
        expect(result.lines[1].capHeight).toBeCloseTo(6, 4);
        // De omtrek ligt binnen het tekstvak op de foto
        expect(result.outline[0].x).toBeGreaterThan(wall.map(shoot)[0].x);
    });

    it('geeft geen maten zonder bruikbare meting', () => {
        const shoot = createCamera({});
        const plane = createWallPlane(wall.map(shoot), photo);
        const from = shoot(door[0]);
        expect(getScale(plane, null, photo)).toBeNull();
        expect(getScale(plane, {from, to: shoot(door[1]), cm: 0}, photo)).toBeNull();
        expect(getScale(plane, {from, to: {x: from.x + 0.001, y: from.y}, cm: 50}, photo)).toBeNull();
    });
});

describe('stand van de camera voor 3D-letters', () => {
    it.each([
        ['recht van voren', {}],
        ['schuin van opzij en omhoog', {yaw: -30, pitch: 15}],
    ])('legt de hoeken terug op hun plek: %s', (_, options) => {
        const corners = wall.map(createCamera(options));
        const {aspect, toPhoto, turn, distance} = getWallPose(corners, photo);
        expect(aspect).toBeCloseTo(1.5, 4);
        expect(distance).toBeGreaterThan(0);
        [{x: 0, y: 0}, {x: aspect, y: 0}, {x: aspect, y: 1}, {x: 0, y: 1}].forEach((point, i) => {
            expect(toPhoto(point).x).toBeCloseTo(corners[i].x, 5);
            expect(toPhoto(point).y).toBeCloseTo(corners[i].y, 5);
        });
        if (!options.yaw) expect(turn).toBeCloseTo(0, 6);
    });
});
