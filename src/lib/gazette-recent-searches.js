import { normalizePortalDate } from "./gazette-parser.js";

const MAX_RECENT_SEARCHES = 10;
const MAX_SEARCH_TERM_LENGTH = 120;
const MAX_LABEL_LENGTH = 240;
const MAX_QUERY_LENGTH = 2048;

/**
 * Validate and normalize recent searches loaded from browser storage.
 * Only the filters created by Gazette Desk are retained; unknown parameters
 * and stored page numbers are discarded.
 *
 * @param {unknown} value
 * @returns {{ query: string, label: string, searchedAt: string }[]}
 */
export function sanitizeRecentSearches(value) {
  if (!Array.isArray(value)) return [];

  const sanitized = [];
  const seenQueries = new Set();

  for (const item of value) {
    if (
      !item ||
      typeof item.query !== "string" ||
      item.query.length > MAX_QUERY_LENGTH ||
      typeof item.label !== "string" ||
      typeof item.searchedAt !== "string"
    ) {
      continue;
    }

    const raw = new URLSearchParams(item.query);
    const deptId = raw.get("deptId") ?? "0";
    const classificationId = raw.get("ClassificationID") ?? "0";
    const searchTerm = (raw.get("SearchTerm") ?? "")
      .replace(/\s+/g, " ")
      .trim();
    const rawDate = (raw.get("SDate") ?? "").trim();

    if (
      !/^\d{1,3}$/.test(deptId) ||
      !/^\d{1,3}$/.test(classificationId) ||
      searchTerm.length > MAX_SEARCH_TERM_LENGTH ||
      rawDate.length > 32 ||
      (rawDate && normalizePortalDate(rawDate) === null)
    ) {
      continue;
    }

    const params = new URLSearchParams({
      deptId,
      ClassificationID: classificationId,
      SearchTerm: searchTerm,
      SDate: rawDate,
      PageNo: "1",
    });
    const query = params.toString();
    if (seenQueries.has(query)) continue;

    const searchedAt = new Date(item.searchedAt);
    if (!Number.isFinite(searchedAt.getTime())) continue;

    const label = item.label.trim().slice(0, MAX_LABEL_LENGTH);
    sanitized.push({
      query,
      label: label || "All Gazette records",
      searchedAt: searchedAt.toISOString(),
    });
    seenQueries.add(query);

    if (sanitized.length >= MAX_RECENT_SEARCHES) break;
  }

  return sanitized;
}
