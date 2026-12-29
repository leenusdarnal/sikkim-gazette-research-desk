import { normalizePortalDate } from "./gazette-parser.js";

/**
 * Compare a portal listing with first-page PDF evidence.
 * The PDF heading is preferred. Some scans omit the masthead from selectable
 * text, so the printed S.G.P.G. footer is used as a guarded fallback.
 * This is a discovery warning only; it does not determine legal effect.
 *
 * @param {{ gazetteNumber?: string; date?: string; department?: string }} listing
 * @param {string} firstPageText
 * @returns {{
 *   status: 'consistent' | 'partial' | 'review' | 'not-compared';
 *   comparedFields: string[];
 *   unavailableFields: string[];
 *   pdfGazetteNumber: string | null;
 *   pdfDate: string | null;
 *   pdfDepartment: string | null;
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
      pdfDepartment: null,
      warnings: [],
      comparedFields: [],
      unavailableFields: [],
    };
  }

  const gazetteStart = text.search(/SIKKIM\s+GOVERNMENT\s+GAZETTE/i);
  const governmentStart = text.search(/\bGOVERNMENT\s+OF\s+SIKKIM\b/i);
  const headerStart = gazetteStart >= 0 ? gazetteStart : governmentStart;
  if (headerStart < 0) {
    return {
      status: "not-compared",
      pdfGazetteNumber: null,
      pdfDate: null,
      pdfDepartment: null,
      comparedFields: [],
      unavailableFields: [],
      warnings: [],
    };
  }

  const header = text.slice(headerStart, headerStart + 1200);
  const numberMatch = header.match(/\bNo\.?\s*(\d{1,5})\b/i);
  const footerStart = text.search(
    /\bS\.?\s*G\.?\s*P\.?\s*G\.?\s*[-.]\s*\d{1,5}\b/i,
  );
  const footer = footerStart >= 0 ? text.slice(footerStart) : "";
  const footerNumberMatch = footer.match(
    /\bS\.?\s*G\.?\s*P\.?\s*G\.?\s*[-.]\s*(\d{1,5})\b/i,
  );
  const dateMatch = header.match(
    /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+(\d{1,2})\s*(?:st|nd|rd|th)?\s+([A-Za-z]{3,9}),?\s+(\d{4})\b/i,
  );
  const footerDateMatch = footer.match(
    /\bDt\s*:?\s*-?\s*(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/i,
  );
  const departmentMatch = header.match(
    /\bGOVERNMENT\s+OF\s+SIKKIM[\s,:-]+([A-Z0-9&().,\-\s]{2,160}?\bDEPARTMENT)\b/i,
  );

  const pdfGazetteNumber = footerNumberMatch?.[1] ?? numberMatch?.[1] ?? null;
  const pdfDate = footerDateMatch
    ? normalizePortalDate(
        footerDateMatch[3] +
          "-" +
          footerDateMatch[2].padStart(2, "0") +
          "-" +
          footerDateMatch[1].padStart(2, "0"),
      )
    : dateMatch
      ? normalizePortalDate(
          dateMatch[1] + " " + dateMatch[2] + " " + dateMatch[3],
        )
      : null;
  const pdfDepartment =
    departmentMatch?.[1]?.replace(/\s+/g, " ").trim() ?? null;
  const warnings = [];

  /** @param {string | number | null | undefined} value */
  const normalizeGazetteNumber = (value) => {
    const normalized = String(value ?? "")
      .trim()
      .replace(/^0+(?=\d)/, "");
    return normalized;
  };
  const listingNumber = normalizeGazetteNumber(listing.gazetteNumber);
  const documentNumber = normalizeGazetteNumber(pdfGazetteNumber);
  if (listingNumber && documentNumber && listingNumber !== documentNumber) {
    warnings.push(
      "Potential discrepancy: the PDF heading/footer shows Gazette No. " +
        pdfGazetteNumber +
        ", while the portal lists Gazette No. " +
        String(listing.gazetteNumber).trim() +
        ".",
    );
  }

  const listingDate = normalizePortalDate(String(listing.date ?? ""));
  if (listingDate && pdfDate && listingDate !== pdfDate) {
    warnings.push(
      "Potential date discrepancy: the PDF heading/footer shows " +
        pdfDate +
        ", while the portal listing shows " +
        listingDate +
        ". Verify the original document and issuing record.",
    );
  }

  /** @param {string} value */
  const normalizeDepartment = (value) =>
    value
      .toLocaleLowerCase("en")
      .replace(/&/g, " and ")
      .replace(/\bdepartment\b/g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ");

  const listingDepartment = String(listing.department ?? "").trim();
  if (
    listingDepartment &&
    pdfDepartment &&
    normalizeDepartment(listingDepartment) !==
      normalizeDepartment(pdfDepartment)
  ) {
    const displayPdfDepartment = pdfDepartment
      .toLocaleLowerCase("en")
      .replace(/(^|\s)[a-z]/g, (letter) => letter.toLocaleUpperCase("en"))
      .replace(/\bAnd\b/g, "and");
    warnings.push(
      "Potential department mismatch: the portal lists " +
        listingDepartment +
        ", while the first-page PDF heading identifies " +
        displayPdfDepartment +
        ". Verify the attachment and official record before relying on it.",
    );
  }

  const expectedFields = [
    {
      field: "gazette number",
      listingValue: listingNumber,
      documentValue: documentNumber,
    },
    { field: "date", listingValue: listingDate, documentValue: pdfDate },
    {
      field: "department",
      listingValue: listingDepartment,
      documentValue: pdfDepartment,
    },
  ].filter((entry) => Boolean(entry.listingValue));

  const comparedFields = expectedFields
    .filter((entry) => Boolean(entry.documentValue))
    .map((entry) => entry.field);
  const unavailableFields = expectedFields
    .filter((entry) => !entry.documentValue)
    .map((entry) => entry.field);

  return {
    status: warnings.length
      ? "review"
      : comparedFields.length === 0
        ? "not-compared"
        : unavailableFields.length > 0
          ? "partial"
          : "consistent",
    pdfGazetteNumber,
    pdfDate,
    pdfDepartment,
    comparedFields,
    unavailableFields,
    warnings,
  };
}
