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
  const area = width * height;
  if (!Number.isFinite(area)) {
    throw new TypeError("OCR page area must be a finite number.");
  }

  let scale = Math.min(MAX_OCR_SCALE, Math.sqrt(MAX_OCR_PIXELS / area));
  let pixelWidth = Math.ceil(width * scale);
  let pixelHeight = Math.ceil(height * scale);

  // Canvas dimensions are rounded up to whole pixels. Correct the scale using
  // those actual dimensions, not only the unrounded viewport area.
  while (pixelWidth * pixelHeight > MAX_OCR_PIXELS) {
    const correction = Math.sqrt(
      MAX_OCR_PIXELS / (pixelWidth * pixelHeight),
    );
    // Keep a practical margin to avoid repeated one-pixel corrections.
    scale *= correction * 0.999;
    pixelWidth = Math.ceil(width * scale);
    pixelHeight = Math.ceil(height * scale);
  }

  return scale;
}
