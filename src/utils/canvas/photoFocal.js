/**
 * Leest de brandpuntsafstand (omgerekend naar kleinbeeld) uit een JPEG.
 * Alleen dit ene getal; de rest van de metadata, zoals de GPS-plek, blijft
 * ongemoeid en verdwijnt als de foto opnieuw wordt getekend.
 */
const EXIF_IFD = 0x8769;
const FOCAL_35MM = 0xa405;
const HEADER_SIZE = 128 * 1024; // metadata staat altijd voorin

function findEntry(view, ifd, little, tag) {
    const count = view.getUint16(ifd, little);
    for (let i = 0; i < count; i += 1) {
        const entry = ifd + 2 + i * 12;
        if (view.getUint16(entry, little) === tag) return entry + 8;
    }
    return null;
}

export function parseFocal35(buffer) {
    const view = new DataView(buffer);
    try {
        if (view.getUint16(0) !== 0xffd8) return null; // geen JPEG
        let offset = 2;
        while (view.getUint8(offset) === 0xff && view.getUint8(offset + 1) !== 0xda) {
            const isExif = view.getUint8(offset + 1) === 0xe1 && view.getUint32(offset + 4) === 0x45786966;
            if (isExif) {
                const tiff = offset + 10;
                const little = view.getUint16(tiff) === 0x4949;
                const root = tiff + view.getUint32(tiff + 4, little);
                const pointer = findEntry(view, root, little, EXIF_IFD);
                if (!pointer) return null;
                const exif = tiff + view.getUint32(pointer, little);
                const value = findEntry(view, exif, little, FOCAL_35MM);
                const focal = value ? view.getUint16(value, little) : 0;
                return focal >= 8 && focal <= 1200 ? focal : null;
            }
            offset += 2 + view.getUint16(offset + 2);
        }
    } catch {
        // Afgekapte of vreemde metadata: dan weten we het gewoon niet
    }
    return null;
}

export async function readFocal35(file) {
    return parseFocal35(await file.slice(0, HEADER_SIZE).arrayBuffer());
}
