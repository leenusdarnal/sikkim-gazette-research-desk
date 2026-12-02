export const MAX_OCR_PAGES = 20;
export const MAX_OCR_PIXELS = 2_500_000;
export const MAX_OCR_SCALE = 1.6;

/**
 * Return a bounded number of pages for browser OCR.
 * @param {number} pageCount
 * @param {number} [limit]
 */
export function getOcrPageLimit(pageCount, limit = MAX_OCR_PAGES) {
  if (!Number.isFinite(pageCount) || !Number.isFinite(limit)) return 0;
  return Math.max(
    0,
    Math.min(Math.floor(pageCount), Math.floor(limit), MAX_OCR_PAGES),
  );
}

/**
 * Keep each temporary OCR canvas within a predictable pixel budget.
 * @param {number} width
 * @param {number} height
 */
export function getOcrRenderScale(width, height) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new TypeError("OCR page dimensions must be positive finite numbers.");
  }
  const scale = Math.min(
    MAX_OCR_SCALE,
    Math.sqrt(MAX_OCR_PIXELS / (width * height)),
  );

  // Leave a tiny floating-point safety margin so the rendered canvas never
  // crosses the pixel budget due to rounding at the exact square-root limit.
  return scale * (1 - Number.EPSILON * 4);
}
