import { getGazetteRecordKey } from "./gazette-identity.js";
import { normalizePortalDate, safePdfUrl } from "./gazette-parser.js";

const OFFICIAL_PORTAL_URL =
  "https://www.sikkim.gov.in/mygovernment/gazettes";
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Convert a portal date to the ISO calendar date used by PostgreSQL.
 * The original display value is retained separately for provenance.
 *
 * @param {string} value
 * @returns {string | null}
 */
function toIsoDate(value) {
  const normalized = normalizePortalDate(value);
  if (normalized === null) {
    throw new Error("Gazette listing date is not a valid calendar date.");
  }
  if (!normalized) return null;

  const match = normalized.match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);
  if (!match) {
    throw new Error("Gazette listing date could not be normalized.");
  }

  const month = MONTHS.findIndex(
    (name) => name.toLowerCase() === match[2].toLowerCase(),
  );
  if (month < 0) {
    throw new Error("Gazette listing date contains an unknown month.");
  }

  return [
    match[3],
    String(month + 1).padStart(2, "0"),
    match[1].padStart(2, "0"),
  ].join("-");
}

/**
 * Validate and normalize an official portal listing before it is persisted.
 * The portal and PDF URLs are revalidated; caller-supplied source URLs are
 * never trusted. Listing identity remains separate from PDF content identity.
 *
 * @param {unknown} input
 * @returns {{
 *   identityKey: string;
 *   gazetteNumber: string | null;
 *   title: string;
 *   classification: string | null;
 *   department: string | null;
 *   listedDate: string | null;
 *   listedDateDisplay: string | null;
 *   sourceUrl: string;
 *   sourcePdfUrl: string;
 * }}
 */
export function normalizeArchiveRecord(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Gazette record must be an object.");
  }

  const record = /** @type {Record<string, unknown>} */ (input);
  /**
   * @param {string} key
   * @param {number} maxLength
   * @param {string} [fallback]
   */
  const readText = (key, maxLength, fallback = "") => {
    const value = record[key];
    if (value === undefined || value === null) return fallback;
    if (typeof value !== "string") {
      throw new Error(`Gazette record ${key} must be text.`);
    }

    const normalized = value.normalize("NFKC").replace(/\s+/g, " ").trim();
    if (normalized.length > maxLength) {
      throw new Error(`Gazette record ${key} exceeds its allowed length.`);
    }
    return normalized || fallback;
  };

  const gazetteNumber = readText("gazetteNumber", 120) || null;
  const title = readText("title", 1000, "Title not listed");
  const classification = readText("classification", 300) || null;
  const department = readText("department", 300) || null;
  const listedDateDisplay = readText("date", 80) || null;
  const listedDate = listedDateDisplay ? toIsoDate(listedDateDisplay) : null;
  const rawPdfUrl = readText("pdfUrl", 4096);
  const sourcePdfUrl = safePdfUrl(rawPdfUrl);

  if (!sourcePdfUrl) {
    throw new Error("Gazette PDF URL is not on the official allowlist.");
  }

  const identityKey = getGazetteRecordKey({
    gazetteNumber: gazetteNumber ?? undefined,
    title,
    date: listedDateDisplay ?? undefined,
    department: department ?? undefined,
    classification: classification ?? undefined,
    pdfUrl: sourcePdfUrl,
    sourceUrl: OFFICIAL_PORTAL_URL,
  });

  if (!identityKey || identityKey.length > 2048) {
    throw new Error("Gazette listing identity exceeds the supported length.");
  }

  return {
    identityKey,
    gazetteNumber,
    title,
    classification,
    department,
    listedDate,
    listedDateDisplay,
    sourceUrl: OFFICIAL_PORTAL_URL,
    sourcePdfUrl,
  };
}
