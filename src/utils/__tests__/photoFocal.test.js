import {describe, expect, it} from 'vitest';
import {parseFocal35} from '../canvas/photoFocal.js';

// Begin van een JPEG met alleen een merk en brandpuntsafstand 77 mm
const HEADER = '/9j/4AAQSkZJRgABAQAAAQABAAD/4QBGRXhpZgAATU0AKgAAAAgAAgEPAAIAAAAFAAAAJodpAAQAAAABAAAALAAAAABUZXN0AAAAAaQFAAMAAAABAE0AAAAAAAD/2wBD';
const toBuffer = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer;

describe('photoFocal', () => {
    it('leest de brandpuntsafstand uit de metadata', () => {
        expect(parseFocal35(toBuffer(HEADER))).toBe(77);
    });

    it('geeft niets bij een kapot of ander bestand', () => {
        expect(parseFocal35(toBuffer(HEADER).slice(0, 40))).toBeNull();
        expect(parseFocal35(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer)).toBeNull();
        expect(parseFocal35(new ArrayBuffer(0))).toBeNull();
    });
});
