/**
 * Van foto naar centimeters.
 *
 * De vier hoeken van het gedicht liggen op de muur. Samen vormen ze een
 * rechthoek die de camera schuin kan zien. Draai je dat beeld terug, dan is
 * elke afstand op die muur te vergelijken met één afstand die de gebruiker
 * zelf heeft gemeten, zoals een deur of een raam.
 *
 * Punten staan als fractie van de foto (0..1), zie photoPlacement.js.
 */
import {invert, project, squareToQuad, toPixels} from './photoPlacement.js';

// Brandpuntsafstand, omgerekend naar kleinbeeld (diagonaal 43,27 mm). Alleen
// van belang bij een schuine foto; recht van voren valt hij weg. Staat hij niet
// in de foto, dan nemen we de hoofdcamera van een telefoon.
const FULL_FRAME_DIAGONAL = 43.27;
const PHONE_FOCAL = 26;

const MIN_REFERENCE = 0.02; // fractie van de fotodiagonaal

/** Verhouding breedte/hoogte van de rechthoek op de muur zelf. */
function getAspect(m, focal) {
    const length = (x, y, z) => Math.hypot(x / focal, y / focal, z);
    return length(m[0], m[3], m[6]) / length(m[1], m[4], m[7]);
}

/**
 * Het vlak van de muur, met de hoogte van het tekstvak als eenheid.
 * `toWall` legt een punt op de foto op de muur, `toPhoto` doet het omgekeerde.
 */
export function createWallPlane(corners, photo) {
    // Het midden van de foto is waar de camera recht naartoe kijkt
    const center = {x: photo.width / 2, y: photo.height / 2};
    const quad = toPixels(corners, photo).map((p) => ({x: p.x - center.x, y: p.y - center.y}));
    const matrix = squareToQuad(quad);
    const inverse = invert(matrix);
    const focal = Math.hypot(photo.width, photo.height) * (photo.focal35 || PHONE_FOCAL) / FULL_FRAME_DIAGONAL;
    const aspect = getAspect(matrix, focal);

    return {
        aspect,
        toWall(point) {
            const p = project(inverse, {
                x: point.x * photo.width - center.x,
                y: point.y * photo.height - center.y,
            });
            return {x: p.x * aspect, y: p.y};
        },
        toPhoto(point) {
            const p = project(matrix, {x: point.x / aspect, y: point.y});
            return {x: (p.x + center.x) / photo.width, y: (p.y + center.y) / photo.height};
        },
    };
}

/** Te korte lijnen geven onbruikbare maten: elke pixel telt dan mee. */
export function isUsableReference({from, to}, photo) {
    const length = Math.hypot((to.x - from.x) * photo.width, (to.y - from.y) * photo.height);
    return length >= Math.hypot(photo.width, photo.height) * MIN_REFERENCE;
}

/** Hoeveel centimeter één eenheid op de muur is, of null als dat niet te zeggen is. */
export function getScale(plane, reference, photo) {
    if (!(reference?.cm > 0) || !isUsableReference(reference, photo)) return null;
    const from = plane.toWall(reference.from);
    const to = plane.toWall(reference.to);
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    return Number.isFinite(length) && length > 0 ? reference.cm / length : null;
}

/**
 * Maten van het gedicht op de muur.
 *
 * @param {object} options
 * @param {{x,y,width,height}} options.box - tekstvak in de eenheden van het gedicht
 * @param {Array} options.corners - hoeken van dat vak op de foto
 * @param {{width,height,focal35}} options.photo - fotomaat in pixels, brandpunt in mm
 * @param {{from,to,cm}} options.reference - de zelf gemeten afstand
 * @param {Array} options.lines - regels met hun plek in het gedicht, uit de renderer
 * @returns maten in centimeters, of null zonder bruikbare meting
 */
export function measurePoem({box, corners, photo, reference, lines}) {
    if (!corners || !lines?.length) return null;
    const plane = createWallPlane(corners, photo);
    const scale = getScale(plane, reference, photo);
    if (!scale) return null;

    const cmX = (plane.aspect * scale) / box.width;
    const cmY = scale / box.height;
    const left = Math.min(...lines.map((line) => line.left));
    const right = Math.max(...lines.map((line) => line.left + line.width));
    const top = Math.min(...lines.map((line) => line.baseline - line.capHeight));
    const bottom = Math.max(...lines.map((line) => line.baseline));

    const toPhoto = (x, y) => plane.toPhoto({
        x: ((x - box.x) / box.width) * plane.aspect,
        y: (y - box.y) / box.height,
    });

    return {
        width: (right - left) * cmX,
        height: (bottom - top) * cmY,
        lines: lines.map((line) => ({
            role: line.role,
            text: line.text,
            left: (line.left - left) * cmX,
            width: line.width * cmX,
            capHeight: line.capHeight * cmY,
            baseline: (line.baseline - top) * cmY,
        })),
        // Hoeken van het beschilderde vlak op de foto, voor de maattekening
        outline: [toPhoto(left, top), toPhoto(right, top), toPhoto(right, bottom), toPhoto(left, bottom)],
    };
}
