/**
 * Find PDF URLs referenced by more than one row in the current result set.
 * This is an integrity signal only: callers must keep every portal row.
 *
 * @param {Array<{ pdfUrl?: string | null }>} records
 * @returns {Set<string>}
 */
export function findRepeatedPdfUrls(records) {
  const counts = new Map();

  for (const record of Array.isArray(records) ? records : []) {
    const pdfUrl =
      typeof record?.pdfUrl === "string" ? record.pdfUrl.trim() : "";
    if (!pdfUrl) continue;
    counts.set(pdfUrl, (counts.get(pdfUrl) ?? 0) + 1);
  }

  return new Set(
    [...counts.entries()]
      .filter(([, count]) => count > 1)
      .map(([pdfUrl]) => pdfUrl),
  );
}
