/**
 * Build the live announcement for the PDF page currently displayed.
 *
 * @param {number} pageNumber
 * @param {number} pageCount
 * @returns {string}
 */
export function getPdfPageAnnouncement(pageNumber, pageCount) {
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    return "PDF page information is unavailable.";
  }

  if (!Number.isInteger(pageCount) || pageCount < 1) {
    return "PDF page " + pageNumber + " displayed.";
  }

  const boundedPage = Math.min(pageNumber, pageCount);
  return "Page " + boundedPage + " of " + pageCount + " displayed.";
}
