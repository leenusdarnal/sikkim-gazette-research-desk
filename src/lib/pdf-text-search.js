/**
 * Find bounded, page-aware snippets in text extracted from a PDF.
 *
 * @param {{ page: number, text: string }[]} pages
 * @param {string} query
 * @param {{ maxMatchesPerPage?: number, contextBefore?: number, contextAfter?: number }} [options]
 */
export function findPdfTextMatches(pages, query, options = {}) {
  const term = typeof query === "string" ? query.trim() : "";
  if (!term || !Array.isArray(pages)) return [];

  const maxMatchesPerPage = normalizeLimit(options.maxMatchesPerPage, 25);
  const contextBefore = normalizeLimit(options.contextBefore, 90);
  const contextAfter = normalizeLimit(options.contextAfter, 130);
  if (maxMatchesPerPage === 0) return [];

  const normalizedTerm = term.toLocaleLowerCase();
  const matches = [];

  for (const item of pages) {
    if (
      !item ||
      !Number.isInteger(item.page) ||
      item.page < 1 ||
      typeof item.text !== "string" ||
      !item.text
    ) {
      continue;
    }

    const normalizedText = item.text.toLocaleLowerCase();
    let from = 0;
    let count = 0;

    while (count < maxMatchesPerPage) {
      const offset = normalizedText.indexOf(normalizedTerm, from);
      if (offset < 0) break;

      matches.push({
        page: item.page,
        excerpt: item.text
          .slice(
            Math.max(0, offset - contextBefore),
            Math.min(item.text.length, offset + term.length + contextAfter),
          )
          .replace(/\s+/g, " ")
          .trim(),
      });

      from = offset + normalizedTerm.length;
      count += 1;
    }
  }

  return matches;
}

/**
 * Merge OCR results without losing searchable text or its original page
 * boundaries. For duplicate extracted entries, retain the longest text for
 * each page. OCR replaces an existing page only when it yields more text.
 *
 * @param {{ page: number, text: string }[]} existingPages
 * @param {Map<number, string>} recognizedPages
 */
export function mergeOcrPageText(existingPages, recognizedPages) {
  const pages = new Map();

  for (const item of Array.isArray(existingPages) ? existingPages : []) {
    if (
      item &&
      Number.isInteger(item.page) &&
      item.page > 0 &&
      typeof item.text === "string"
    ) {
      const existing = pages.get(item.page);
      if (existing === undefined || item.text.length > existing.length) {
        pages.set(item.page, item.text);
      }
    }
  }

  if (recognizedPages instanceof Map) {
    for (const [page, rawText] of recognizedPages) {
      if (!Number.isInteger(page) || page < 1 || typeof rawText !== "string") {
        continue;
      }
      const text = rawText.trim();
      if (!text) continue;

      const existing = pages.get(page);
      if (existing === undefined || text.length > existing.length) {
        pages.set(page, text);
      }
    }
  }

  return [...pages.entries()]
    .sort(([left], [right]) => left - right)
    .map(([page, text]) => ({ page, text }));
}

/**
 * Average valid Tesseract confidence values (0–100).
 *
 * @param {number[]} values
 * @returns {number | null}
 */
export function averageOcrConfidence(values) {
  if (!Array.isArray(values)) return null;
  const valid = values.filter(
    (value) => Number.isFinite(value) && value >= 0 && value <= 100,
  );
  if (!valid.length) return null;
  return valid.reduce((sum, value) => sum + value, 0) / valid.length;
}

/**
 * @param {unknown} value
 * @param {number} fallback
 * @returns {number}
 */
function normalizeLimit(value, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1000, Math.floor(value)));
}

/**
 * Identify pages that are candidates for OCR because selectable text is sparse.
 * This is a heuristic, not proof that a page is scanned; blank pages can also
 * be returned. Page numbers remain one-based to match PDF.js.
 *
 * @param {{ page: number, text: string }[]} pages
 * @param {number} pageLimit
 * @param {number} [minimumCharacters]
 * @returns {number[]}
 */
export function getOcrCandidatePages(pages, pageLimit, minimumCharacters = 40) {
  if (
    !Array.isArray(pages) ||
    !Number.isInteger(pageLimit) ||
    pageLimit < 1 ||
    !Number.isFinite(minimumCharacters) ||
    minimumCharacters < 0
  ) {
    return [];
  }

  const candidates = new Set();
  for (const item of pages) {
    if (
      !item ||
      !Number.isInteger(item.page) ||
      item.page < 1 ||
      item.page > pageLimit ||
      typeof item.text !== "string"
    ) {
      continue;
    }
    if (item.text.trim().length < minimumCharacters) {
      candidates.add(item.page);
    }
  }

  return [...candidates].sort((left, right) => left - right);
}


/**
 * Split a plain-text PDF excerpt into escaped-by-default segments for safe
 * highlighted rendering. The caller must render segments as text nodes.
 *
 * @param {string} excerpt
 * @param {string} query
 * @returns {{ text: string; matched: boolean }[]}
 */
export function splitPdfMatchExcerpt(excerpt, query) {
  if (typeof excerpt !== "string" || !excerpt) return [];
  const term = typeof query === "string" ? query.trim() : "";
  if (!term) return [{ text: excerpt, matched: false }];

  const normalizedExcerpt = excerpt.toLocaleLowerCase();
  const normalizedTerm = term.toLocaleLowerCase();
  if (!normalizedTerm) return [{ text: excerpt, matched: false }];

  const segments = [];
  let cursor = 0;
  while (cursor < excerpt.length) {
    const offset = normalizedExcerpt.indexOf(normalizedTerm, cursor);
    if (offset < 0) break;
    if (offset > cursor) {
      segments.push({ text: excerpt.slice(cursor, offset), matched: false });
    }
    const end = offset + term.length;
    segments.push({ text: excerpt.slice(offset, end), matched: true });
    cursor = end;
  }
  if (cursor < excerpt.length) {
    segments.push({ text: excerpt.slice(cursor), matched: false });
  }
  return segments;
}
