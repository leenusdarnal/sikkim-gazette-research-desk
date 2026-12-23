/**
 * Build a source citation for a Gazette, optionally including a verified
 * in-view page number. The portal/PDF metadata remains verbatim and the
 * source provenance is described without embedding an outbound URL.
 *
 * @param {{
 *   title?: string | null;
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

  const title = typeof record.title === "string" ? record.title.trim() : "";

  return (
    (title ? title + ". " : "") +
    "Sikkim Government Gazette No. " +
    (record.gazetteNumber || "—") +
    ", " +
    (record.date || "date not listed") +
    ", " +
    (record.department || "department not listed") +
    pageReference +
    ". Source: official Sikkim Government Gazette; document accessed through Gazette Desk."
  );
}
