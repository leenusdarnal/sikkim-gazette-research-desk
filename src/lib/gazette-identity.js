/**
 * Build a stable bookmark key from the portal listing, not only its PDF URL.
 * Multiple listings can legitimately point to the same source PDF.
 *
 * @param {{
 *   gazetteNumber?: string;
 *   title?: string;
 *   date?: string;
 *   department?: string;
 *   classification?: string;
 *   pdfUrl?: string;
 *   sourceUrl?: string;
 * }} record
 * @returns {string}
 */
export function getGazetteRecordKey(record) {
  /** @param {string | undefined} value */
  const normalize = (value) =>
    String(value ?? "")
      .normalize("NFKC")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleLowerCase("en");

  return [
    record.gazetteNumber,
    record.title,
    record.date,
    record.department,
    record.classification,
    record.pdfUrl,
    record.sourceUrl,
  ]
    .map(normalize)
    .join("\u001f");
}
