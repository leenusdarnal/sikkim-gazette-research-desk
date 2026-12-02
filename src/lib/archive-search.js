const MAX_SEARCH_QUERY_LENGTH = 120;
const MAX_FILTER_LENGTH = 300;
const MAX_PAGE_SIZE = 50;
const DEFAULT_PAGE_SIZE = 20;
const SORT_MODES = new Set([
  "relevance",
  "newest",
  "oldest",
  "number",
  "title",
]);

/** @param {string} value */
function validIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Normalize and bound archive search parameters before they reach SQL.
 *
 * @param {URLSearchParams} params
 * @returns {{ ok: true; value: {
 *   query: string;
 *   department: string;
 *   classification: string;
 *   dateFrom: string;
 *   dateTo: string;
 *   page: number;
 *   pageSize: number;
 *   sort: string;
 * } } | { ok: false; status: number; message: string }}
 */
export function normalizeArchiveSearchInput(params) {
  if (!(params instanceof URLSearchParams)) {
    return {
      ok: false,
      status: 400,
      message: "Search parameters are invalid.",
    };
  }

  const query = (params.get("q") ?? "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();
  const department = (params.get("department") ?? "").trim();
  const classification = (params.get("classification") ?? "").trim();
  const dateFrom = (params.get("dateFrom") ?? "").trim();
  const dateTo = (params.get("dateTo") ?? "").trim();
  const rawPage = params.get("page") ?? "1";
  const rawPageSize = params.get("pageSize") ?? String(DEFAULT_PAGE_SIZE);
  const sort = (params.get("sort") ?? (query ? "relevance" : "newest")).trim();

  if (query.length > MAX_SEARCH_QUERY_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: "Search text is too long (maximum 120 characters).",
    };
  }
  if (
    department.length > MAX_FILTER_LENGTH ||
    classification.length > MAX_FILTER_LENGTH
  ) {
    return {
      ok: false,
      status: 400,
      message: "A search filter exceeds its allowed length.",
    };
  }
  if (dateFrom && !validIsoDate(dateFrom)) {
    return {
      ok: false,
      status: 400,
      message: "The start date must be a valid YYYY-MM-DD date.",
    };
  }
  if (dateTo && !validIsoDate(dateTo)) {
    return {
      ok: false,
      status: 400,
      message: "The end date must be a valid YYYY-MM-DD date.",
    };
  }
  if (dateFrom && dateTo && dateFrom > dateTo) {
    return {
      ok: false,
      status: 400,
      message: "The start date must not be after the end date.",
    };
  }

  const page = Number(rawPage);
  const pageSize = Number(rawPageSize);
  if (
    !/^[1-9]\d{0,3}$/.test(rawPage) ||
    !Number.isSafeInteger(page) ||
    page > 1000
  ) {
    return {
      ok: false,
      status: 400,
      message: "The requested archive page is invalid.",
    };
  }
  if (
    !/^[1-9]\d{0,2}$/.test(rawPageSize) ||
    !Number.isSafeInteger(pageSize) ||
    pageSize > MAX_PAGE_SIZE
  ) {
    return {
      ok: false,
      status: 400,
      message: "Page size must be between 1 and 50.",
    };
  }
  if (!SORT_MODES.has(sort)) {
    return {
      ok: false,
      status: 400,
      message: "The requested sort order is invalid.",
    };
  }

  return {
    ok: true,
    value: {
      query,
      department,
      classification,
      dateFrom,
      dateTo,
      page,
      pageSize,
      sort,
    },
  };
}

/**
 * Convert PostgreSQL ts_headline sentinel markers to safe plain-text segments.
 * The renderer should render each segment as a text node, never as HTML.
 *
 * @param {unknown} value
 * @returns {{ text: string; matched: boolean }[]}
 */
export function splitArchiveSearchSnippet(value) {
  if (typeof value !== "string" || !value) return [];
  const start = "\uE000";
  const end = "\uE001";
  const parts = [];
  let cursor = 0;

  while (cursor < value.length) {
    const matchStart = value.indexOf(start, cursor);
    if (matchStart < 0) break;
    const matchEnd = value.indexOf(end, matchStart + start.length);
    if (matchEnd < 0) break;
    if (matchStart > cursor) {
      parts.push({ text: value.slice(cursor, matchStart), matched: false });
    }
    parts.push({
      text: value.slice(matchStart + start.length, matchEnd),
      matched: true,
    });
    cursor = matchEnd + end.length;
  }

  if (cursor < value.length) {
    parts.push({ text: value.slice(cursor), matched: false });
  }
  if (parts.length === 0) return [{ text: value, matched: false }];
  return parts;
}

/**
 * Allow only HTTPS external evidence URLs and reject embedded credentials.
 * @param {unknown} value
 * @returns {string | null}
 */
export function safeArchiveEvidenceUrl(value) {
  if (typeof value !== "string" || value.length > 4096) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      !url.hostname ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}
