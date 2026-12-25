/**
 * Maakt het Muurvoorstel als pdf. Draait in de browser (gratis voorbeeld met
 * watermerk) en op de server (het bestelde voorstel), zodat het voorbeeld
 * precies laat zien wat iemand koopt.
 */
import {degrees, LineCapStyle, PDFDocument, rgb} from '@cantoo/pdf-lib';
import fontkit from '@cantoo/fontkit';
import {formatArea, formatCm, formatDate, RIGHTS} from './format.js';

const PAGE = {width: 595.28, height: 841.89};
const MARGIN = 56;
const WIDTH = PAGE.width - MARGIN * 2;
const BOTTOM = 64;

const INK = rgb(0.17, 0.08, 0.04);
const SOFT = rgb(0.42, 0.34, 0.3);
const ACCENT = rgb(0.58, 0.21, 0.07);
const RULE = rgb(0.82, 0.77, 0.72);
const WHITE = rgb(1, 1, 1);

const hexToRgb = (hex) => rgb(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

/** Eén vel papier met een schrijfpositie die naar beneden loopt. */
class Sheet {
    constructor(doc, fonts) {
        this.doc = doc;
        this.fonts = fonts;
        this.addPage();
    }

    addPage() {
        this.page = this.doc.addPage([PAGE.width, PAGE.height]);
        this.y = PAGE.height - MARGIN;
    }

    space(amount) {
        this.y -= amount;
    }

    /** Begint een nieuw vel als er minder dan `height` over is. */
    reserve(height) {
        if (this.y - height >= BOTTOM) return false;
        this.addPage();
        return true;
    }

    wrap(text, {font = 'regular', size = 11, width = WIDTH} = {}) {
        const face = this.fonts[font];
        const fits = (value) => face.widthOfTextAtSize(value, size) <= width;
        return text.split('\n').flatMap((paragraph) => {
            const lines = [''];
            paragraph.split(' ').forEach((word) => {
                const current = lines.at(-1);
                const candidate = current ? `${current} ${word}` : word;
                if (fits(candidate)) {
                    lines[lines.length - 1] = candidate;
                    return;
                }
                if (current) lines.push('');
                // Een woord dat zelf te lang is, breken we af
                [...word].forEach((char) => {
                    if (!fits(lines.at(-1) + char)) lines.push('');
                    lines[lines.length - 1] += char;
                });
            });
            return lines;
        });
    }

    text(text, {font = 'regular', size = 11, leading = 1.5, color = INK, x = MARGIN, width = WIDTH, align} = {}) {
        this.wrap(text, {font, size, width}).forEach((line) => {
            this.reserve(size * leading);
            this.y -= size * leading;
            const shift = align === 'center' ? (width - this.fonts[font].widthOfTextAtSize(line, size)) / 2 : 0;
            this.page.drawText(line, {x: x + shift, y: this.y, size, font: this.fonts[font], color});
        });
    }

    /** Losse tekst op een vaste plek, zonder de schrijfpositie te verplaatsen. */
    label(text, x, y, {font = 'regular', size = 9, color = INK, align = 'left'} = {}) {
        const width = this.fonts[font].widthOfTextAtSize(text, size);
        const shift = {left: 0, center: width / 2, right: width}[align];
        this.page.drawText(text, {x: x - shift, y, size, font: this.fonts[font], color});
        return width;
    }

    heading(title, intro) {
        this.text(title, {font: 'bold', size: 24, leading: 1.25});
        this.space(8);
        if (intro) {
            this.text(intro, {color: SOFT});
            this.space(8);
        }
        this.space(8);
    }

    subheading(title) {
        this.reserve(60);
        this.space(16);
        this.text(title, {font: 'bold', size: 13, leading: 1.4});
        this.space(4);
    }

    rule(y = this.y, x = MARGIN, width = WIDTH) {
        this.page.drawLine({start: {x, y}, end: {x: x + width, y}, thickness: 0.75, color: RULE});
    }

    /** Afbeelding, zo groot als past; geeft het vlak terug waar hij staat. */
    image(image, maxHeight) {
        const scale = Math.min(WIDTH / image.width, maxHeight / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        const x = MARGIN + (WIDTH - width) / 2;
        this.y -= height;
        this.page.drawImage(image, {x, y: this.y, width, height});
        return {x, y: this.y, width, height};
    }

    facts(rows) {
        rows.forEach(([name, value, swatch]) => {
            const lines = this.wrap(value, {width: WIDTH - 160});
            this.reserve(lines.length * 16 + 12);
            this.rule();
            this.y -= 18;
            this.label(name, MARGIN, this.y, {size: 10, color: SOFT});
            if (swatch) {
                this.page.drawRectangle({
                    x: MARGIN + 160, y: this.y - 3, width: 14, height: 14,
                    color: swatch, borderColor: RULE, borderWidth: 0.75,
                });
            }
            lines.forEach((line, index) => {
                if (index) this.y -= 16;
                this.label(line, MARGIN + 160 + (swatch ? 22 : 0), this.y, {size: 11});
            });
            this.y -= 8;
        });
        this.rule();
    }
}

function drawCover(sheet, {proposal, image, date}) {
    sheet.image(image, 500);
    sheet.space(26);
    sheet.text('Voorstel voor een gedicht op de muur', {font: 'bold', size: 26, leading: 1.2});
    sheet.space(8);
    sheet.text(proposal.place, {size: 14, color: ACCENT});
    sheet.space(14);
    const {name, organisation} = proposal.applicant;
    sheet.text([name, organisation].filter(Boolean).join(', '), {size: 11, color: SOFT});
    sheet.text(formatDate(date), {size: 11, color: SOFT});
}

function drawPoem(sheet, {proposal}) {
    const {poem, motivation} = proposal;
    sheet.heading(poem.title || 'Het gedicht');
    const size = poem.lines.length > 30 ? 10.5 : 13;
    poem.lines.forEach((line) => (line ? sheet.text(line, {size, leading: 1.6}) : sheet.space(size)));
    sheet.space(10);
    sheet.text(poem.author, {font: 'italic', size, color: ACCENT});
    sheet.space(10);
    if (motivation) {
        sheet.subheading('Waarom dit gedicht, op deze plek');
        sheet.text(motivation);
    }
    sheet.subheading('Rechten op het gedicht');
    sheet.text(RIGHTS[poem.rights], {color: SOFT});
}

/** Maatlijn met streepjes aan de uiteinden en de maat in het midden. */
function drawDimension(sheet, from, to, text) {
    const {page} = sheet;
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const tick = {x: -Math.sin(angle) * 5, y: Math.cos(angle) * 5};
    const segments = [
        [from, to],
        ...[from, to].map((p) => [{x: p.x - tick.x, y: p.y - tick.y}, {x: p.x + tick.x, y: p.y + tick.y}]),
    ];
    segments.forEach(([start, end]) => page.drawLine({start, end, thickness: 3.5, color: WHITE, lineCap: LineCapStyle.Round}));
    segments.forEach(([start, end]) => page.drawLine({start, end, thickness: 1.25, color: ACCENT}));

    const width = sheet.fonts.bold.widthOfTextAtSize(text, 10) + 12;
    const middle = {x: (from.x + to.x) / 2, y: (from.y + to.y) / 2};
    page.drawRectangle({x: middle.x - width / 2, y: middle.y - 8.5, width, height: 17, color: WHITE, borderColor: ACCENT, borderWidth: 0.75});
    sheet.label(text, middle.x, middle.y - 3.5, {font: 'bold', size: 10, align: 'center'});
}

/** Schuift een zijde van het gedicht naar buiten, of naar de overkant als de foto daar ophoudt. */
function offsetEdge(edges, frame, distance) {
    const inside = (p) => p.x >= frame.x + 6 && p.x <= frame.x + frame.width - 6
        && p.y >= frame.y + 6 && p.y <= frame.y + frame.height - 6;
    const shifted = edges.map(([a, b, inner]) => {
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        let normal = {x: -(b.y - a.y) / length, y: (b.x - a.x) / length};
        const away = (a.x - inner.x) * normal.x + (a.y - inner.y) * normal.y;
        if (away < 0) normal = {x: -normal.x, y: -normal.y};
        return [a, b].map((p) => ({x: p.x + normal.x * distance, y: p.y + normal.y * distance}));
    });
    return shifted.find((edge) => edge.every(inside)) ?? edges[0].slice(0, 2);
}

function drawMeasurements(sheet, {proposal, image}) {
    const {measurements, style} = proposal;
    sheet.heading('Maten op de muur');
    const frame = sheet.image(image, 400);
    const toPage = (p) => ({x: frame.x + p.x * frame.width, y: frame.y + (1 - p.y) * frame.height});
    const [topLeft, topRight, bottomRight, bottomLeft] = measurements.outline.map(toPage);

    drawDimension(sheet, ...offsetEdge([[bottomLeft, bottomRight, topLeft], [topLeft, topRight, bottomLeft]], frame, 16),
        formatCm(measurements.width));
    drawDimension(sheet, ...offsetEdge([[bottomRight, topRight, topLeft], [bottomLeft, topLeft, topRight]], frame, 16),
        formatCm(measurements.height));

    const {from, to, cm} = measurements.reference;
    sheet.page.drawLine({start: toPage(from), end: toPage(to), thickness: 3, color: WHITE});
    sheet.page.drawLine({start: toPage(from), end: toPage(to), thickness: 1.25, color: INK, dashArray: [4, 3]});

    const body = measurements.lines.find((line) => line.role === 'line');
    sheet.space(20);
    sheet.facts([
        ['Breedte en hoogte', `${formatCm(measurements.width)} breed, ${formatCm(measurements.height)} hoog`],
        ['Vlak op de muur', formatArea(measurements.width, measurements.height)],
        ...(body ? [['Hoofdletters in de tekst', `${formatCm(body.capHeight)} hoog`]] : []),
        ['Kleur', `${style.colorName || 'Eigen kleur'}, ${style.color}`, hexToRgb(style.color)],
        ['Lettertype', style.font],
        ['Afwerking', style.paint],
    ]);
    sheet.space(8);
    sheet.text(
        `De maten zijn berekend vanaf de foto. De stippellijn is op de muur nagemeten: ${formatCm(cm)}. `
        + 'Laat de schilder altijd zelf inmeten voor de verf op de muur gaat.',
        {size: 9.5, color: SOFT}
    );
}

function drawPainterSheet(sheet, {proposal, image}) {
    const {measurements} = proposal;
    sheet.heading('Voor de schilder',
        'Alle maten gelden vanaf de linkerbovenhoek van het gedicht. '
        + '"Tot de voet" is de afstand van de bovenkant naar de lijn waar de letters op staan.');

    const columns = [
        {title: 'Tot de voet', key: 'baseline', x: 300},
        {title: 'Van links', key: 'left', x: 362},
        {title: 'Breed', key: 'width', x: 420},
        {title: 'Hoofdletter', key: 'capHeight', x: WIDTH},
    ];
    const drawHead = () => {
        sheet.y -= 12;
        sheet.label('Regel', MARGIN, sheet.y, {size: 9, color: SOFT});
        columns.forEach(({title, x}) => sheet.label(title, MARGIN + x, sheet.y, {size: 9, color: SOFT, align: 'right'}));
        sheet.y -= 7;
        sheet.rule();
    };

    drawHead();
    measurements.lines.forEach((line) => {
        const font = {title: 'bold', author: 'italic'}[line.role] ?? 'regular';
        const text = sheet.wrap(line.text, {font, size: 10.5, width: 225});
        if (sheet.reserve(text.length * 14 + 10)) drawHead();
        sheet.y -= 15;
        columns.forEach(({key, x}) => sheet.label(formatCm(line[key]), MARGIN + x, sheet.y, {size: 10, align: 'right'}));
        text.forEach((part, index) => {
            if (index) sheet.y -= 14;
            sheet.label(part, MARGIN, sheet.y, {font, size: 10.5});
        });
        sheet.y -= 7;
        sheet.rule();
    });
    sheet.space(10);
    sheet.text('Maak eerst een kleurproef op de muur zelf. Een scherm toont kleuren anders dan verf.', {size: 9.5, color: SOFT});
    const room = sheet.y - BOTTOM - 24;
    if (room > 180) {
        sheet.space(24);
        sheet.image(image, Math.min(room, 380));
    }
}

function drawNeighbourLetter(sheet, {proposal, image}) {
    const {poem, measurements, place, applicant} = proposal;
    const poemName = poem.title ? `"${poem.title}" van ${poem.author}` : `een gedicht van ${poem.author}`;
    sheet.heading('Beste buurtgenoot');
    sheet.text(
        `Ik wil graag een gedicht op een muur bij ons in de buurt laten schilderen: ${poemName}. `
        + `De muur staat aan ${place}. Het gedicht wordt ongeveer ${formatCm(measurements.width)} breed `
        + `en ${formatCm(measurements.height)} hoog. Zo kan het eruitzien:`
    );
    sheet.space(16);
    sheet.image(image, 360);
    sheet.space(12);
    sheet.text('Wat vind je ervan? Ik hoor het graag, ook als je twijfelt of ertegen bent. '
        + 'Ben je het ermee eens, zet dan je handtekening op de lijst die ik bij me heb.');
    sheet.space(14);
    sheet.text('Groet,');
    sheet.text([applicant.name, applicant.organisation].filter(Boolean).join(', '), {font: 'bold'});
    sheet.space(22);
    sheet.label('Je bereikt me via', MARGIN, sheet.y, {size: 10, color: SOFT});
    sheet.rule(sheet.y - 3, MARGIN + 96, WIDTH - 96);
}

function drawSignatures(sheet, {proposal}) {
    sheet.heading('Handtekeningen',
        `Wie hieronder tekent, is het eens met het gedicht op de muur aan ${proposal.place} zoals in dit voorstel.`);
    const columns = [{title: 'Naam', x: 0}, {title: 'Adres', x: 165}, {title: 'Handtekening', x: 335}];
    const rowHeight = 30;
    const top = sheet.y;
    const rows = Math.floor((top - 24 - BOTTOM) / rowHeight);
    columns.forEach(({title, x}) => sheet.label(title, MARGIN + x, top - 12, {size: 9, color: SOFT}));
    for (let row = 0; row <= rows; row += 1) sheet.rule(top - 20 - row * rowHeight);
    columns.slice(1).forEach(({x}) => sheet.page.drawLine({
        start: {x: MARGIN + x - 8, y: top - 20},
        end: {x: MARGIN + x - 8, y: top - 20 - rows * rowHeight},
        thickness: 0.75,
        color: RULE,
    }));
    sheet.y = BOTTOM;
}

function drawBlank(sheet, name, x = MARGIN, width = WIDTH) {
    const start = sheet.label(name, x, sheet.y, {size: 10, color: SOFT}) + 8;
    sheet.rule(sheet.y - 3, x + start, width - start);
}

function drawOwnerPermission(sheet, {proposal}) {
    const {place, poem, measurements} = proposal;
    sheet.heading('Toestemming van de eigenaar');
    sheet.space(8);
    drawBlank(sheet, 'Ondergetekende');
    sheet.space(28);
    sheet.text(
        `is eigenaar van de muur aan ${place}, of mag namens de eigenaar beslissen, en geeft toestemming om daarop `
        + `het gedicht ${poem.title ? `"${poem.title}" ` : ''}van ${poem.author} te laten schilderen, ongeveer `
        + `${formatCm(measurements.width)} breed en ${formatCm(measurements.height)} hoog, zoals in dit voorstel.`
    );
    sheet.subheading('Afspraken');
    ['Het gedicht blijft minstens staan tot', 'Onderhoud en herstel door', 'Verwijderen of overschilderen op kosten van']
        .forEach((name) => {
            sheet.space(24);
            drawBlank(sheet, name);
        });
    sheet.subheading('Ondertekening');
    sheet.space(20);
    drawBlank(sheet, 'Plaats en datum', MARGIN, WIDTH / 2 - 12);
    drawBlank(sheet, 'Handtekening', MARGIN + WIDTH / 2 + 12, WIDTH / 2 - 12);
    sheet.space(36);
    sheet.text('Is de muur van een VvE of corporatie? Vraag dan om een schriftelijk besluit en voeg dat bij dit voorstel.',
        {size: 9.5, color: SOFT});
}

function drawChecklist(sheet, {proposal}) {
    sheet.heading('Wat je nog regelt', 'Regels verschillen per gemeente. Dit is wat er meestal gevraagd wordt.');
    const items = [
        ['De eigenaar', 'Laat de toestemming op de vorige pagina tekenen.'],
        ['De buren', 'Neem de brief en de handtekeningenlijst mee. Den Haag vraagt voor subsidie bijvoorbeeld '
            + 'handtekeningen van twee derde van de buren binnen 30 meter die de muur kunnen zien.'],
        ['De gemeente', 'Vraag of je een vergunning nodig hebt, zeker bij een monument of beschermd stadsgezicht. '
            + 'Vraag meteen naar subsidie voor muurschilderingen of buurtinitiatieven.'],
        ['Een schilder', 'Vraag twee offertes en geef de pagina voor de schilder mee. '
            + 'Voor subsidie moet het vaak een professionele kunstenaar zijn.'],
        ['De begroting', 'Zet de schilder, de steiger of hoogwerker, het schoonmaken van de muur en een '
            + 'beschermlaag tegen graffiti erop, en wie wat betaalt.'],
        ['De rechten', RIGHTS[proposal.poem.rights] + (proposal.poem.rights === 'permission'
            ? ' Voeg die toestemming schriftelijk bij.' : '')],
    ];
    items.forEach(([name, text]) => {
        const lines = sheet.wrap(text, {width: WIDTH - 28, size: 11});
        sheet.reserve(lines.length * 17 + 34);
        sheet.space(6);
        sheet.page.drawRectangle({x: MARGIN, y: sheet.y - 14.5, width: 11, height: 11, borderColor: INK, borderWidth: 0.9});
        sheet.text(name, {font: 'bold', x: MARGIN + 28, width: WIDTH - 28, leading: 1.3});
        sheet.text(text, {x: MARGIN + 28, width: WIDTH - 28});
        sheet.space(6);
    });
}

/**
 * Is dit een JPEG die in het pdf past, of bij een poster: heeft hij precies de
 * maat voor de drukker? Zo weten we het voordat iemand betaalt.
 */
export async function isUsableImage(bytes, pixels) {
    try {
        const {width, height} = await (await PDFDocument.create()).embedJpg(bytes);
        return pixels ? width === pixels.width && height === pixels.height : Math.min(width, height) >= 100;
    } catch {
        return false;
    }
}

const SECTIONS = [
    drawCover, drawPoem, drawMeasurements,
    drawPainterSheet, drawNeighbourLetter, drawSignatures, drawOwnerPermission, drawChecklist,
];
const PREVIEW_SECTIONS = 3;

function drawFooters(doc, fonts, {watermark, reference}) {
    const pages = doc.getPages();
    pages.forEach((page, index) => {
        const left = watermark ? 'Voorbeeld van gedichtgevel.nl' : `Gemaakt met gedichtgevel.nl${reference ? `, bestelling ${reference}` : ''}`;
        page.drawText(left, {x: MARGIN, y: 34, size: 8.5, font: fonts.regular, color: SOFT});
        const number = `${index + 1} van ${pages.length}`;
        page.drawText(number, {
            x: PAGE.width - MARGIN - fonts.regular.widthOfTextAtSize(number, 8.5),
            y: 34, size: 8.5, font: fonts.regular, color: SOFT,
        });
        if (!watermark) return;
        const size = 92;
        const angle = Math.PI / 4;
        const width = fonts.bold.widthOfTextAtSize('VOORBEELD', size);
        const x = PAGE.width / 2 - (width / 2) * Math.cos(angle) + (size / 3) * Math.sin(angle);
        const y = PAGE.height / 2 - (width / 2) * Math.sin(angle) - (size / 3) * Math.cos(angle);
        const style = {size, font: fonts.bold, rotate: degrees(45)};
        // Eerst wit, anders valt het watermerk weg op een donkere muur
        page.drawText('VOORBEELD', {x: x + 2, y: y - 2, ...style, color: WHITE, opacity: 0.55});
        page.drawText('VOORBEELD', {x, y, ...style, color: ACCENT, opacity: 0.35});
    });
}

/**
 * @param {object} options
 * @param {object} options.proposal - gecontroleerd voorstel, zie schema.js
 * @param {Uint8Array} options.image - JPEG van de muur met het gedicht
 * @param {{regular, bold, italic}} options.fonts - bytes van de lettertypen
 * @param {boolean} [options.preview] - alleen de eerste onderdelen, met watermerk
 * @param {boolean} [options.watermark] - watermerk op alle pagina's
 * @param {string} [options.reference] - bestelnummer voor onderaan de pagina
 * @param {Date|string} [options.date]
 * @returns {Promise<Uint8Array>}
 */
export async function buildProposalPdf({proposal, image, fonts: fontBytes, preview = false, watermark = preview, reference, date = new Date()}) {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    const names = ['regular', 'bold', 'italic'];
    const faces = await Promise.all(names.map((name) => doc.embedFont(fontBytes[name], {subset: true})));
    const fonts = Object.fromEntries(names.map((name, i) => [name, faces[i]]));
    const context = {proposal, image: await doc.embedJpg(image), date};

    const title = `Muurvoorstel ${proposal.place}`;
    doc.setTitle(title, {showInWindowTitleBar: true});
    doc.setAuthor(proposal.applicant.name);
    doc.setLanguage('nl-NL');
    doc.setCreator('gedichtgevel.nl');

    SECTIONS.slice(0, preview ? PREVIEW_SECTIONS : undefined)
        .forEach((draw) => draw(new Sheet(doc, fonts), context));
    drawFooters(doc, fonts, {watermark, reference});
    return doc.save();
}
