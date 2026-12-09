import { load } from "cheerio";

const PORTAL_URL = "https://www.sikkim.gov.in/mygovernment/gazettes";
const PDF_ORIGIN = "https://www.sikkim.gov.in";
const ALLOWED_PDF_HOSTS = new Set(["sikkim.gov.in", "www.sikkim.gov.in"]);
const GAZETTE_PAGE_SIZE = 10;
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

/** @param {string | undefined | null} value */
function clean(value) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

/**
 * Validate a calendar date and return the portal's expected "27 Nov 2026" form.
 * ISO input is accepted for shareable links and normalized before the portal call.
 *
 * @param {string} value
 * @returns {string | null}
 */
export function normalizePortalDate(value) {
  const input = clean(value);
  if (!input) return "";

  let year;
  let month;
  let day;
  const iso = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    const portal = input.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})$/);
    if (!portal) return null;

    day = Number(portal[1]);
    year = Number(portal[3]);
    const monthName = portal[2].slice(0, 3).toLowerCase();
    month = MONTHS.findIndex((name) => name.toLowerCase() === monthName) + 1;
  }

  if (
    !Number.isInteger(year) ||
    year < 1900 ||
    year > 2200 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return String(day) + " " + MONTHS[month - 1] + " " + String(year);
}

/**
 * Accept only HTTPS Gazette PDFs on the two official Sikkim government hosts.
 *
 * @param {string} href
 * @returns {string | null}
 */
export function safePdfUrl(href) {
  try {
    const url = new URL(href, PDF_ORIGIN);
    if (
      url.protocol !== "https:" ||
      !ALLOWED_PDF_HOSTS.has(url.hostname.toLowerCase()) ||
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(url.pathname);
    } catch {
      return null;
    }

    const prefix = "/uploads/Gazette/";
    if (!decodedPath.startsWith(prefix)) return null;

    const filename = decodedPath.slice(prefix.length);
    if (
      !filename ||
      filename === "." ||
      filename === ".." ||
      filename.includes("/") ||
      filename.includes("\\") ||
      filename.includes("%") ||
      /[\u0000-\u001F\u007F]/.test(filename) ||
      !/\.pdf$/i.test(filename)
    ) {
      return null;
    }

    // Preserve URL encoding in the canonical path; strip query and fragment data.
    return url.origin + url.pathname;
  } catch {
    return null;
  }
}

/**
 * Parse the official Gazette listing table.
 *
 * @param {string} html
 * @returns {{
 *   records: Array<{
 *     gazetteNumber: string;
 *     title: string;
 *     classification: string;
 *     department: string;
 *     date: string;
 *     pdfUrl: string;
 *     sourceUrl: string;
 *   }>;
 *   hasNextPage: boolean;
 * }}
 */
export function parseGazetteListing(html) {
  const $ = load(html);
  /** @type {Array<{ gazetteNumber: string; title: string; classification: string; department: string; date: string; pdfUrl: string; sourceUrl: string }>} */
  const records = [];
  let rowCount = 0;

  $("#DataGrid tbody tr").each((_, row) => {
    const cells = $(row).children("th, td");
    if (cells.length < 6) return;

    const values = cells.toArray().map((cell) => clean($(cell).text()));
    const [gazetteNumber, title, classification, department, date] = values;
    if (!gazetteNumber && !title) return;

    rowCount += 1;

    const downloadCell = cells.eq(5);
    const pdfHref =
      downloadCell.find("a[href]").first().attr("href") ??
      $(row)
        .find("a[href]")
        .toArray()
        .map((link) => $(link).attr("href") ?? "")
        .find((href) => /\.pdf(?:$|\?)/i.test(href));
    if (!pdfHref) return;

    const pdfUrl = safePdfUrl(pdfHref);
    if (!pdfUrl) return;

    records.push({
      gazetteNumber,
      title: title || "Title not listed",
      classification,
      department,
      date,
      pdfUrl,
      sourceUrl: PORTAL_URL,
    });
  });

  return {
    records,
    // The official portal's bootpag markup reports a placeholder last page (NaN).
    // Its actual result page size is ten rows, so this is the only trustworthy
    // next-page signal available without making a second upstream request.
    hasNextPage: rowCount >= GAZETTE_PAGE_SIZE,
  };
}
