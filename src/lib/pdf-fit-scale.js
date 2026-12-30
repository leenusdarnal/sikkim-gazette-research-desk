/**
 * Return a PDF.js render scale that fits the available width before applying
 * the user's zoom multiplier. On desktop, pages wider than the viewport remain
 * bounded at their native width until the user zooms in.
 *
 * @param {number} pageWidth
 * @param {number} availableWidth
 * @param {number} [zoom=1]
 * @returns {number}
 */
export function getPdfViewportScale(pageWidth, availableWidth, zoom = 1) {
  if (
    !Number.isFinite(pageWidth) ||
    pageWidth <= 0 ||
    !Number.isFinite(availableWidth) ||
    availableWidth <= 0 ||
    !Number.isFinite(zoom) ||
    zoom <= 0
  ) {
    return 1;
  }

  const fitScale = Math.min(1, availableWidth / pageWidth);
  return Math.max(0.25, fitScale * zoom);
}
