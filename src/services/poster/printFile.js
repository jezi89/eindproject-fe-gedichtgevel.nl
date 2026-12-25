import {createWallPaintRenderer, toJpeg} from '@/services/canvas/wallPaintRenderer.js';
import {loadPrintPhoto} from './posterPhoto.js';

/** Verf op postermaat, met dezelfde shader als op het scherm. */
async function paint({photo, poem, design, size}) {
    const {font, layout, corners, color, paint: style} = design;
    const renderer = await createWallPaintRenderer(document.createElement('canvas'), {maxText: 4096});
    try {
        await renderer.setPhoto(photo);
        renderer.setPoem(poem, font, layout);
        renderer.setCorners(corners);
        renderer.setPaint(color, style);
        return renderer.toCanvas(size);
    } finally {
        renderer.destroy();
    }
}

/**
 * Het bestand voor de drukker, precies zo groot als `size`.
 * @returns {Promise<Blob>} JPEG
 */
export async function createPrintFile({design, poem, light, size, renderLetters}) {
    const photo = await loadPrintPhoto(design.photo);
    const canvas = design.letters === 'verf'
        ? await paint({photo, poem, design, size})
        : await renderLetters({
            photo: {image: photo, focal35: design.photo.focal35},
            corners: design.corners, box: design.box, lines: design.renderer.getLines(),
            fontName: design.font, material: design.letters, light, size,
        });
    return toJpeg(canvas);
}
