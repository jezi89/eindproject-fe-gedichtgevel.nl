import { useMemo } from 'react';
import { isMobileViewport } from '../../utils/viewport.js';

// Startgrootte uit useCanvasState. We passen het gedicht op déze maat in het
// scherm, zodat de lettergrootte-slider daarna nog gewoon vergroot en verkleint.
const BASE_FONT_SIZE = 20;
const BASE_LINE_HEIGHT = 30;
const MIN_READABLE_SIZE = 14;
const SIDE_MARGIN = 20;
const TOOLBAR_SPACE = 72;

let measureContext = null;
function measureLongestLine(lines, fontFamily) {
  measureContext ??= document.createElement('canvas').getContext('2d');
  measureContext.font = `${BASE_FONT_SIZE}px "${fontFamily}", serif`;
  return lines.reduce(
    (max, line) => Math.max(max, measureContext.measureText(line).width),
    1
  );
}

function getMobileScale(canvasWidth, availableHeight, lines, fontFamily) {
  const fitWidth =
    (canvasWidth - SIDE_MARGIN * 2) / measureLongestLine(lines, fontFamily);
  const contentHeight =
    BASE_FONT_SIZE * 2.25 + 40 + lines.length * BASE_LINE_HEIGHT;
  // Een lang gedicht mag onder het scherm uitlopen (slepen kan), maar de
  // letters worden niet onleesbaar klein om het passend te krijgen.
  const fitHeight = Math.max(
    availableHeight / contentHeight,
    MIN_READABLE_SIZE / BASE_FONT_SIZE
  );
  return Math.min(1, fitWidth, fitHeight);
}

/**
 * Hook for responsive text positioning in PIXI canvas
 */
export function useResponsiveTextPosition(canvasWidth, canvasHeight, fontSize, lineHeight, poemLines = [], fontFamily = 'Lato') {
  return useMemo(() => {
    const titleHeight = fontSize * 1.5;
    const authorHeight = fontSize * 0.75;
    const poemHeight = poemLines.length * lineHeight;
    const spacing = 20;

    const totalContentHeight = titleHeight + spacing + authorHeight + spacing + poemHeight;

    const containerX = canvasWidth / 2;

    const isMobile = isMobileViewport(canvasWidth, canvasHeight);
    const topMargin = isMobile
      ? Math.max(32, canvasHeight * 0.1)
      : Math.max(60, canvasHeight * 0.15);
    const containerY = topMargin;

    const authorY = titleHeight + spacing;
    const poemStartY = authorY + authorHeight + spacing;

    const scaleFactor = isMobile
      ? getMobileScale(
          canvasWidth,
          canvasHeight - topMargin - TOOLBAR_SPACE,
          poemLines,
          fontFamily
        )
      : 1;

    return {
      containerX,
      containerY,
      authorY,
      poemStartY,
      scaleFactor,
      totalContentHeight,
      debug: {
        canvasWidth,
        canvasHeight,
        totalContentHeight,
        topMargin,
        isContentTooTall: totalContentHeight > canvasHeight * 0.8,
        scaleFactor
      }
    };
  }, [canvasWidth, canvasHeight, fontSize, lineHeight, poemLines, fontFamily]);
}
