import {describe, expect, it} from 'vitest';
import {getPosterCrop, getPosterDpi} from '../canvas/posterCrop.js';

describe('uitsnede voor de poster', () => {
    it('schuift bij een liggende foto van links naar rechts', () => {
        const photo = {width: 4032, height: 3024};
        expect(getPosterCrop(photo, 0)).toMatchObject({x: 0, y: 0, width: 2016, height: 3024, axis: 'x'});
        expect(getPosterCrop(photo, 1).x).toBeCloseTo(2016);
    });

    it('schuift bij een lange smalle foto van boven naar onder', () => {
        expect(getPosterCrop({width: 1000, height: 2000}, 1)).toMatchObject({x: 0, y: 500, width: 1000, axis: 'y'});
    });

    it('heeft niets te schuiven als de foto al past', () => {
        expect(getPosterCrop({width: 2400, height: 3600}).axis).toBeNull();
    });

    it('houdt de beeldhoek gelijk: dezelfde lens in pixels', () => {
        const photo = {width: 4032, height: 3024, focal35: 26};
        const crop = getPosterCrop(photo);
        expect(crop.focal35 * Math.hypot(crop.width, crop.height)).toBeCloseTo(26 * Math.hypot(4032, 3024));
    });

    it('rekent uit hoe scherp de muur wordt', () => {
        expect(getPosterDpi(3600, 60)).toBe(152);
    });
});
