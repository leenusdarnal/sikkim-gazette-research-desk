/**
 * Build a source citation for a Gazette, optionally including a verified
 * in-view page number. The portal/PDF metadata remains verbatim and the
 * original PDF URL is retained as the source link.
 *
 * @param {{
 *   gazetteNumber?: string | null;
 *   date?: string | null;
 *   department?: string | null;
 *   pdfUrl: string;
 * }} record
 * @param {number} [page]
 * @returns {string}
 */
export function buildGazetteCitation(record, page) {
  const pageReference =
    typeof page === "number" && Number.isInteger(page) && page > 0
      ? ", p. " + page
      : "";

  return (
    "Sikkim Government Gazette No. " +
    (record.gazetteNumber || "—") +
    ", " +
    (record.date || "date not listed") +
    ", " +
    (record.department || "department not listed") +
    pageReference +
    ". Original PDF: " +
    record.pdfUrl
  );
}
