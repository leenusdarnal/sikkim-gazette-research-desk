import { normalizePortalDate } from "./gazette-parser.js";

/**
 * Compare a portal listing with the first-page PDF header.
 * This is a discovery warning only; it does not determine legal effect.
 *
 * @param {{ gazetteNumber?: string; date?: string }} listing
 * @param {string} firstPageText
 * @returns {{
 *   status: 'consistent' | 'review' | 'not-compared';
 *   pdfGazetteNumber: string | null;
 *   pdfDate: string | null;
 *   warnings: string[];
 * }}
 */
export function compareGazetteMetadata(listing, firstPageText) {
  const text = String(firstPageText ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) {
    return {
      status: "not-compared",
      pdfGazetteNumber: null,
      pdfDate: null,
      warnings: [],
    };
  }

  const gazetteStart = text.search(/SIKKIM\s+GOVERNMENT\s+GAZETTE/i);
  if (gazetteStart < 0) {
    return {
      status: "not-compared",
      pdfGazetteNumber: null,
      pdfDate: null,
      warnings: [],
    };
  }

  const header = text.slice(gazetteStart, gazetteStart + 700);
  const numberMatch = header.match(/\bNo\.?\s*(\d{1,5})\b/i);
  const dateMatch = header.match(
    /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+(\d{1,2})\s*(?:st|nd|rd|th)?\s+([A-Za-z]{3,9}),?\s+(\d{4})\b/i,
  );

  const pdfGazetteNumber = numberMatch?.[1] ?? null;
  const pdfDate = dateMatch
    ? normalizePortalDate(
        dateMatch[1] + " " + dateMatch[2] + " " + dateMatch[3],
      )
    : null;
  const warnings = [];

  const listingNumber = String(listing.gazetteNumber ?? "").trim();
  if (listingNumber && pdfGazetteNumber && listingNumber !== pdfGazetteNumber) {
    warnings.push(
      "Potential discrepancy: the PDF header shows Gazette No. " +
        pdfGazetteNumber +
        ", while the portal lists Gazette No. " +
        listingNumber +
        ".",
    );
  }

  const listingDate = normalizePortalDate(String(listing.date ?? ""));
  if (listingDate && pdfDate && listingDate !== pdfDate) {
    warnings.push(
      "Potential date discrepancy: the PDF header shows " +
        pdfDate +
        ", while the portal listing shows " +
        listingDate +
        ". Verify the original document and issuing record.",
    );
  }

  const comparable = Boolean(
    (listingNumber && pdfGazetteNumber) || (listingDate && pdfDate),
  );

  return {
    status: warnings.length
      ? "review"
      : comparable
        ? "consistent"
        : "not-compared",
    pdfGazetteNumber,
    pdfDate,
    warnings,
  };
}

