/**
 * Text formatting utilities for poem display
 * Extracted from PoemResultItem for reusability
 */

/**
 * Get text with tooltip for long content
 * @param {string} text - The text to format
 * @param {number} maxLength - Maximum length before truncation
 * @returns {Object} Object with display text and optional title
 */
const getTitleWithTooltip = (text, maxLength = 50) => {
  if (!text) {
    return { display: "", title: undefined };
  }

  if (text.length > maxLength) {
    return {
      display: text.substring(0, maxLength) + "...",
      title: text,
    };
  }

  return { display: text, title: undefined };
};

/**
 * Format poem title for display
 * @param {string} title - The poem title
 * @param {number} maxLength - Maximum display length
 * @returns {Object} Formatted title object
 */
const formatPoemTitle = (title, maxLength = 60) => {
  return getTitleWithTooltip(title, maxLength);
};

/**
 * Straatgedichten leveren makers als "Paul Snoek|Paul Snoek|Ruben van Gogh":
 * dubbele namen eruit en leesbaar gescheiden.
 * @param {string} author - De ruwe auteursnaam
 * @returns {string} Namen gescheiden door komma's
 */
const formatAuthor = (author) =>
  [...new Set((author || "").split("|").map((name) => name.trim()))]
    .filter(Boolean)
    .join(", ") || "Onbekende dichter";

/**
 * Validate poem object has required properties
 * @param {Object} poem - The poem object to validate
 * @returns {boolean} Whether poem is valid
 */
const isValidPoem = (poem) => {
  return (
    poem &&
    typeof poem === "object" &&
    poem.title &&
    poem.author &&
    Array.isArray(poem.lines)
  );
};

/**
 * Get poem display properties with validation
 * Always returns an object to avoid conditional rendering issues
 * @param {Object} poem - The poem object
 * @returns {Object} Display properties (never null)
 */
export const getPoemDisplayProps = (poem) => {
  // Always return an object to prevent conditional hook issues
  if (!poem || typeof poem !== "object") {
    return {
      title: { display: "Zonder titel", title: undefined },
      author: {
        display: formatAuthor(""),
        title: undefined,
      },
      lineCount: 0,
      isShort: true,
      isValid: false,
    };
  }

  return {
    title: formatPoemTitle(poem.title || "Zonder titel"),
    author: {
      display: formatAuthor(poem.author),
    },
    lineCount: poem.lines?.length || 0,
    isShort: !poem.lines || poem.lines.length <= 4,
    isValid: isValidPoem(poem),
  };
};
