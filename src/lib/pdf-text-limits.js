export const MAX_PDF_TEXT_PAGES = 200;
export const MAX_PDF_TEXT_CHARACTERS = 1_000_000;
export const MAX_PDF_PAGE_TEXT_CHARACTERS = 100_000;

/**
 * Join PDF.js text items without retaining more than the requested characters.
 * @param {Array<{str?: unknown}>} items
 * @param {number} [maxCharacters]
 */
export function joinPdfTextItems(
  items,
  maxCharacters = Number.POSITIVE_INFINITY,
) {
  const limit = Number.isFinite(maxCharacters)
    ? Math.max(0, Math.floor(maxCharacters))
    : Number.MAX_SAFE_INTEGER;
  const parts = [];
  let characterCount = 0;

  for (const item of items) {
    if (characterCount >= limit) break;
    if (typeof item?.str !== "string") continue;
    const separator = parts.length > 0 ? " " : "";
    const available = limit - characterCount - separator.length;
    if (available <= 0) break;
    const value = item.str.slice(0, available);
    parts.push(value);
    characterCount += separator.length + value.length;
    if (value.length < item.str.length) break;
  }

  return parts.join(" ").replace(/\s+/g, " ").trim();
}
