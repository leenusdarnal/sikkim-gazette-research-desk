import { getGazetteRecordKey } from "./gazette-identity.js";
import { safePdfUrl } from "./gazette-parser.js";

const OFFICIAL_GAZETTE_SOURCE =
  "https://www.sikkim.gov.in/mygovernment/gazettes";
const MAX_BOOKMARKS = 200;

/**
 * Validate and normalize a locally stored Gazette record before it can be
 * rendered or opened. Browser storage is user-editable and is never trusted.
 *
 * @param {unknown} value
 * @returns {{
 *  title: string;
 *  gazetteNumber: string;
 *  date: string;
 *  department: string;
 *  classification: string;
 *  pdfUrl: string;
 *  sourceUrl: string;
 * } | null}
 */
export function sanitizeSavedGazetteRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const record = /** @type {Record<string, unknown>} */ (value);
  const title = boundedText(record.title, 500);
  const pdfUrl =
    typeof record.pdfUrl === "string" ? safePdfUrl(record.pdfUrl) : null;

  if (!title || !pdfUrl) return null;

  return {
    title,
    gazetteNumber: boundedText(record.gazetteNumber, 32),
    date: boundedText(record.date, 64),
    department: boundedText(record.department, 180),
    classification: boundedText(record.classification, 180),
    pdfUrl,
    // Saved data cannot replace the official source listing with an arbitrary
    // host; all current records originate from this portal.
    sourceUrl: OFFICIAL_GAZETTE_SOURCE,
  };
}

/**
 * Sanitize, deduplicate and cap local bookmarks.
 *
 * @param {unknown} values
 * @param {number} [limit]
 */
export function sanitizeSavedGazetteRecords(values, limit = MAX_BOOKMARKS) {
  if (!Array.isArray(values) || !Number.isFinite(limit) || limit <= 0) {
    return [];
  }

  const maximum = Math.min(MAX_BOOKMARKS, Math.floor(limit));
  const seen = new Set();
  const records = [];

  for (const value of values) {
    const record = sanitizeSavedGazetteRecord(value);
    if (!record) continue;

    const key = getGazetteRecordKey(record);
    if (seen.has(key)) continue;

    seen.add(key);
    records.push(record);
    if (records.length >= maximum) break;
  }

  return records;
}

/**
 * @param {unknown} value
 * @param {number} maxLength
 */
function boundedText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}
