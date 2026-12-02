const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

/** @param {unknown} value @returns {number | null} */
function parseGazetteDate(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const normalized = value.trim();
  let year;
  let month;
  let day;

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]) - 1;
    day = Number(iso[3]);
  } else {
    const portal = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/.exec(normalized);
    if (!portal) return null;
    day = Number(portal[1]);
    month = MONTHS.indexOf(portal[2].toLowerCase());
    year = Number(portal[3]);
  }

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 0 ||
    month > 11 ||
    day < 1 ||
    day > 31
  )
    return null;

  const timestamp = Date.UTC(year, month, day);
  const date = new Date(timestamp);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month ||
    date.getUTCDate() !== day
  )
    return null;

  return timestamp;
}

/**
 * Sort only the currently loaded portal page. This never implies that the
 * current page's rows represent the complete Gazette archive.
 * @param {Array<{ gazetteNumber: string, title: string, date: string, department: string, classification: string, pdfUrl: string, sourceUrl: string }>} records
 * @param {"newest" | "oldest" | "number" | "title"} [mode]
 */
export function sortGazetteRecords(records, mode = "newest") {
  if (!Array.isArray(records)) return [];
  const collator = new Intl.Collator("en", {
    numeric: true,
    sensitivity: "base",
  });

  return records
    .map((record, index) => ({ record, index }))
    .sort((left, right) => {
      let comparison = 0;
      if (mode === "number") {
        const a = String(left.record?.gazetteNumber ?? "").trim();
        const b = String(right.record?.gazetteNumber ?? "").trim();
        if (!a && !b) comparison = 0;
        else if (!a) comparison = 1;
        else if (!b) comparison = -1;
        else comparison = collator.compare(a, b);
      } else if (mode === "title") {
        comparison = collator.compare(
          String(left.record?.title ?? ""),
          String(right.record?.title ?? ""),
        );
      } else {
        const a = parseGazetteDate(left.record?.date);
        const b = parseGazetteDate(right.record?.date);
        if (a === null && b === null) comparison = 0;
        else if (a === null) comparison = 1;
        else if (b === null) comparison = -1;
        else comparison = mode === "oldest" ? a - b : b - a;
      }

      return comparison || left.index - right.index;
    })
    .map(({ record }) => record);
}
