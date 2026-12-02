/**
 * Verified portal attachment errors. Keep the listing record visible because
 * its metadata is still useful, but prevent the incorrect PDF from being
 * presented as a usable attachment.
 */
const KNOWN_ATTACHMENT_ISSUES = new Map([
  [
    "https://sikkim.gov.in/uploads/Gazette/347_20250922.pdf",
    {
      listingDepartment: "Excise Department",
      pdfDepartment: "Land Revenue and Disaster Management Department",
      detail:
        "The linked PDF is a 2008 land-registration-fee corrigendum (Gazette No. 347), not the 2025 Excise notification described by this portal row.",
      verified: true,
    },
  ],
]);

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

/**
 * Return a verified attachment warning for a known incorrect portal link.
 * Match on the complete canonical PDF URL, never on title or Gazette number.
 *
 * @param {{ pdfUrl?: string | null }} record
 */
export function getKnownAttachmentIssue(record) {
  const pdfUrl =
    typeof record?.pdfUrl === "string" ? record.pdfUrl.trim() : "";
  return KNOWN_ATTACHMENT_ISSUES.get(pdfUrl) ?? null;
}
