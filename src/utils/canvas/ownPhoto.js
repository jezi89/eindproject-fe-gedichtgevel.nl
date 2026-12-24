import {drawScaled} from '@/services/canvas/wallPaintRenderer.js';
import {readFocal35} from './photoFocal.js';

const MAX_SIZE = 2048;

/**
 * Maakt van een camerafoto een JPEG van hooguit 2048 px. Opnieuw tekenen zet
 * de foto rechtop en haalt de metadata weg, waaronder de GPS-locatie. Alleen de
 * brandpuntsafstand blijft bewaard: die is nodig om op de muur te meten.
 */
export async function prepareOwnPhoto(file) {
    const objectUrl = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = objectUrl;
        await image.decode();
        const scale = Math.min(1, MAX_SIZE / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = drawScaled(image, image.naturalWidth * scale, image.naturalHeight * scale);
        return {
            url: canvas.toDataURL('image/jpeg', 0.86),
            alt: 'Eigen foto',
            source: 'own',
            width: canvas.width,
            height: canvas.height,
            focal35: await readFocal35(file),
        };
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export async function dataUrlToBlob(dataUrl) {
    const response = await fetch(dataUrl);
    return response.blob();
}
