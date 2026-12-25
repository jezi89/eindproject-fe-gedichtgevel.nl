import {drawScaled, loadPhoto} from '@/services/canvas/wallPaintRenderer.js';
import {getPosterCrop} from '@/utils/canvas/posterCrop.js';
import {readFocal35} from '@/utils/canvas/photoFocal.js';

const SCREEN_HEIGHT = 1800;
const PRINT_HEIGHT = 3600; // 150 dpi voor de muur; de letters worden scherper getekend

/**
 * De camerafoto op volle grootte. Te groot voor het concept in sessionStorage,
 * dus na herladen is hij weg en moet de gebruiker hem opnieuw kiezen.
 */
let original = null;

function drawCrop({image, width, height}, offset, maxHeight) {
    const {x, y, width: cropWidth, height: cropHeight} = getPosterCrop({width, height}, offset);
    const canvas = document.createElement('canvas');
    canvas.height = Math.round(Math.min(maxHeight, cropHeight) / 3) * 3;
    canvas.width = (canvas.height / 3) * 2;
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, x, y, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    return canvas;
}

/** Andere uitsnede van dezelfde foto. `offset` loopt van 0 naar 1. */
export function cropPosterPhoto(offset) {
    const crop = getPosterCrop(original, offset);
    const canvas = drawCrop(original, offset, SCREEN_HEIGHT);
    return {
        url: canvas.toDataURL('image/jpeg', 0.86),
        alt: 'Eigen foto',
        source: 'own',
        originalId: original.id,
        crop: {offset, axis: crop.axis},
        sourceHeight: Math.round(crop.height),
        width: canvas.width,
        height: canvas.height,
        focal35: crop.focal35,
    };
}

export async function preparePosterPhoto(file) {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.src = objectUrl;
    try {
        await image.decode();
    } catch (error) {
        URL.revokeObjectURL(objectUrl);
        throw error;
    }
    if (original) URL.revokeObjectURL(original.objectUrl);
    original = {
        id: crypto.randomUUID(), image, objectUrl,
        width: image.naturalWidth, height: image.naturalHeight, focal35: await readFocal35(file),
    };
    return cropPosterPhoto(0.5);
}

export const hasPrintPhoto = (photo) => photo.source === 'preset' || photo.originalId === original?.id;

/** De muur zo groot als we hem hebben, als canvas. */
export async function loadPrintPhoto(photo) {
    if (photo.source !== 'preset') return drawCrop(original, photo.crop.offset, PRINT_HEIGHT);
    const image = await loadPhoto(photo.printUrl, PRINT_HEIGHT);
    return image.width * 3 === image.height * 2 ? image : drawScaled(image, PRINT_HEIGHT * 2 / 3, PRINT_HEIGHT);
}
