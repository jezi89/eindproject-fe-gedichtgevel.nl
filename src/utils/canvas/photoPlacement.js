/**
 * Waar staat het gedicht op de foto?
 *
 * Een plaatsing bestaat uit het tekstvak (in de eigen eenheden van het gedicht)
 * en de vier hoekpunten daarvan op de foto, als fractie van de fotomaat (0..1).
 * Daardoor klopt een ontwerp op elk scherm, hoe groot het canvas ook is.
 *
 * Volgorde van hoekpunten: linksboven, rechtsboven, rechtsonder, linksonder.
 * Matrices zijn 3x3 en rij voor rij opgeslagen.
 */

const EPSILON = 1e-9;

export function boxCorners({x, y, width, height}) {
    return [
        {x, y},
        {x: x + width, y},
        {x: x + width, y: y + height},
        {x, y: y + height},
    ];
}

/** Projectie van het eenheidsvierkant op een vierhoek (Heckbert). */
export function squareToQuad([p0, p1, p2, p3]) {
    const dx1 = p1.x - p2.x;
    const dx2 = p3.x - p2.x;
    const dy1 = p1.y - p2.y;
    const dy2 = p3.y - p2.y;
    const sx = p0.x - p1.x + p2.x - p3.x;
    const sy = p0.y - p1.y + p2.y - p3.y;
    const det = dx1 * dy2 - dx2 * dy1 || EPSILON;
    const g = (sx * dy2 - dx2 * sy) / det;
    const h = (dx1 * sy - sx * dy1) / det;

    return [
        p1.x - p0.x + g * p1.x, p3.x - p0.x + h * p3.x, p0.x,
        p1.y - p0.y + g * p1.y, p3.y - p0.y + h * p3.y, p0.y,
        g, h, 1,
    ];
}

export function invert(m) {
    const [a, b, c, d, e, f, g, h, i] = m;
    const A = e * i - f * h;
    const B = f * g - d * i;
    const C = d * h - e * g;
    const det = a * A + b * B + c * C || EPSILON;

    return [
        A, c * h - b * i, b * f - c * e,
        B, a * i - c * g, c * d - a * f,
        C, b * g - a * h, a * e - b * d,
    ].map((value) => value / det);
}

export function project(m, {x, y}) {
    const w = m[6] * x + m[7] * y + m[8];
    return {
        x: (m[0] * x + m[1] * y + m[2]) / w,
        y: (m[3] * x + m[4] * y + m[5]) / w,
    };
}

/** Functie die een punt uit de ruimte van het gedicht op de vierhoek legt. */
export function createProjector(box, corners) {
    const matrix = squareToQuad(corners);
    return (point) => project(matrix, {
        x: (point.x - box.x) / box.width,
        y: (point.y - box.y) / box.height,
    });
}

/** Omgekeerd: van een punt op de vierhoek terug naar de ruimte van het gedicht. */
export function createUnprojector(box, corners) {
    const matrix = invert(squareToQuad(corners));
    return (point) => {
        const {x, y} = project(matrix, point);
        return {x: box.x + x * box.width, y: box.y + y * box.height};
    };
}

/** Zelfde vlak op de muur, ander tekstvak: het gedicht zelf verspringt niet. */
export function reframe({box, corners}, nextBox) {
    return {box: nextBox, corners: boxCorners(nextBox).map(createProjector(box, corners))};
}

export function unionBox(boxes) {
    const x = Math.min(...boxes.map((b) => b.x));
    const y = Math.min(...boxes.map((b) => b.y));
    return {
        x,
        y,
        width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
        height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
    };
}

export function moveBox(box, {x, y}) {
    return {...box, x: box.x + x, y: box.y + y};
}

/**
 * Verschuift, draait en schaalt punten zoals twee vingers dat doen:
 * `from` en `to` zijn de vingerposities voor en na de beweging.
 * Met één vinger blijft alleen de verschuiving over.
 */
export function transformByFingers(points, from, to) {
    if (from.length < 2) {
        const dx = to[0].x - from[0].x;
        const dy = to[0].y - from[0].y;
        return points.map((p) => ({x: p.x + dx, y: p.y + dy}));
    }

    const ax = from[1].x - from[0].x;
    const ay = from[1].y - from[0].y;
    const bx = to[1].x - to[0].x;
    const by = to[1].y - to[0].y;
    const length = ax * ax + ay * ay || EPSILON;
    const cos = (ax * bx + ay * by) / length;
    const sin = (ax * by - ay * bx) / length;

    return points.map((p) => {
        const x = p.x - from[0].x;
        const y = p.y - from[0].y;
        return {
            x: to[0].x + x * cos - y * sin,
            y: to[0].y + x * sin + y * cos,
        };
    });
}

export function centerOf(corners) {
    return {
        x: corners.reduce((sum, p) => sum + p.x, 0) / corners.length,
        y: corners.reduce((sum, p) => sum + p.y, 0) / corners.length,
    };
}

/** Schaalt en draait rond het middelpunt; voor toetsenbord en correcties. */
export function scaleAroundCenter(corners, factor) {
    const c = centerOf(corners);
    return corners.map((p) => ({
        x: c.x + (p.x - c.x) * factor,
        y: c.y + (p.y - c.y) * factor,
    }));
}

/** Een vierhoek die naar binnen klapt, is niet meer als vlak te projecteren. */
export function isConvex(corners) {
    return corners.every((p, i) => {
        const next = corners[(i + 1) % 4];
        const afterNext = corners[(i + 2) % 4];
        const cross =
            (next.x - p.x) * (afterNext.y - next.y) -
            (next.y - p.y) * (afterNext.x - next.x);
        return cross > EPSILON;
    });
}

/**
 * Is de vierhoek alleen verschoven, gedraaid en geschaald? Dan geeft deze
 * functie die drie waarden terug, anders null (er is perspectief gebruikt).
 * De hoekpunten staan hier in pixels, niet in fracties.
 */
export function toSimilarity(box, corners) {
    const [tl, tr, br, bl] = corners;
    const width = Math.hypot(tr.x - tl.x, tr.y - tl.y);
    const height = Math.hypot(bl.x - tl.x, bl.y - tl.y);
    const tolerance = Math.max(width, height) * 0.01;

    const closes = Math.hypot(tl.x + br.x - tr.x - bl.x, tl.y + br.y - tr.y - bl.y) < tolerance;
    const dot = (tr.x - tl.x) * (bl.x - tl.x) + (tr.y - tl.y) * (bl.y - tl.y);
    const isSquareAngle = Math.abs(dot) / (width * height || EPSILON) < 0.01;
    const scale = width / box.width;
    const isUniform = Math.abs(height - box.height * scale) < tolerance;
    if (!closes || !isSquareAngle || !isUniform) return null;

    const rotation = Math.atan2(tr.y - tl.y, tr.x - tl.x);
    const cos = Math.cos(rotation) * scale;
    const sin = Math.sin(rotation) * scale;
    return {
        scale,
        rotation,
        x: tl.x - box.x * cos + box.y * sin,
        y: tl.y - box.x * sin - box.y * cos,
    };
}

export function toFractions(points, {width, height}) {
    return points.map((p) => ({x: p.x / width, y: p.y / height}));
}

export function toPixels(points, {width, height}) {
    return points.map((p) => ({x: p.x * width, y: p.y * height}));
}

/** Startplaats: gecentreerd, zo groot als past binnen een marge van de foto. */
export function getDefaultCorners(box, photo) {
    const scale = Math.min((photo.width * 0.76) / box.width, (photo.height * 0.72) / box.height);
    const width = box.width * scale;
    const height = box.height * scale;
    return toFractions(
        boxCorners({
            x: (photo.width - width) / 2,
            y: (photo.height - height) / 2,
            width,
            height,
        }),
        photo
    );
}

const FIT_MARGIN = 0.08;
const MAX_FIT_SCALE = 12;

/**
 * Nieuwe tekst op dezelfde muur: maak hem zo groot als past. Draaiing en
 * perspectief blijven, want die horen bij de muur en niet bij de tekst.
 */
export function refit(placement, nextBox, photo) {
    const flat = toSimilarity(placement.box, toPixels(placement.corners, photo));
    if (flat) {
        const start = toPixels(getDefaultCorners(nextBox, photo), photo);
        const c = centerOf(start);
        const cos = Math.cos(flat.rotation);
        const sin = Math.sin(flat.rotation);
        return {
            box: nextBox,
            corners: toFractions(start.map((p) => ({
                x: c.x + (p.x - c.x) * cos - (p.y - c.y) * sin,
                y: c.y + (p.x - c.x) * sin + (p.y - c.y) * cos,
            })), photo),
        };
    }

    const toPhoto = createProjector(placement.box, placement.corners);
    const old = placement.box;
    const center = {x: old.x + old.width / 2, y: old.y + old.height / 2};
    const cornersAt = (scale) => boxCorners({
        x: center.x - (nextBox.width * scale) / 2,
        y: center.y - (nextBox.height * scale) / 2,
        width: nextBox.width * scale,
        height: nextBox.height * scale,
    }).map(toPhoto);
    const fits = (scale) => {
        const corners = cornersAt(scale);
        return isConvex(corners) && corners.every(({x, y}) => (
            x >= FIT_MARGIN && x <= 1 - FIT_MARGIN && y >= FIT_MARGIN && y <= 1 - FIT_MARGIN
        ));
    };

    let low = 0.02;
    let high = MAX_FIT_SCALE;
    for (let i = 0; i < 24; i += 1) {
        const middle = (low + high) / 2;
        if (fits(middle)) low = middle;
        else high = middle;
    }
    return {box: nextBox, corners: cornersAt(low)};
}
