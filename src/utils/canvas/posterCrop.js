import {PHONE_FOCAL} from './wallMeasure.js';

const RATIO = 2 / 3;

/**
 * Grootste staande uitsnede van 2 bij 3. Eén schuif is genoeg: de uitsnede is
 * altijd even hoog of even breed als de foto.
 *
 * Een uitsnede kijkt smaller dan de hele foto. De brandpuntsafstand rekenen we
 * mee, anders klopt het perspectief van de letters niet.
 */
export function getPosterCrop({width, height, focal35}, offset = 0.5) {
    const isWide = width / height > RATIO;
    const crop = isWide
        ? {width: height * RATIO, height}
        : {width, height: width / RATIO};
    const slack = {x: width - crop.width, y: height - crop.height};
    const axis = Math.max(slack.x / width, slack.y / height) > 0.01 ? (isWide ? 'x' : 'y') : null;
    return {
        ...crop,
        axis,
        x: slack.x * (isWide ? offset : 0),
        y: slack.y * (isWide ? 0 : offset),
        focal35: (focal35 || PHONE_FOCAL) * Math.hypot(width, height) / Math.hypot(crop.width, crop.height),
    };
}

/** Pixels per inch die de foto op een poster van 60 cm hoog overhoudt. */
export const getPosterDpi = (pixels, cm) => Math.round(pixels / (cm / 2.54));
