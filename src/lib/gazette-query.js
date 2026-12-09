import { normalizePortalDate } from "./gazette-parser.js";

const MAX_PAGE = 500;
const MAX_QUERY_LENGTH = 120;

/**
 * Parse and validate untrusted values before they are forwarded to the official portal.
 *
 * @param {URLSearchParams} params
 * @param {string[]} allowedDepartments
 * @param {string[]} allowedClassifications
 * @param {number} [maxPage]
 * @returns {{
 *   ok: true;
 *   deptId: string;
 *   classificationId: string;
 *   searchTerm: string;
 *   date: string;
 *   page: number;
 * } | {
 *   ok: false;
 *   status: 400;
 *   message: string;
 * }}
 */
export function validateGazetteQuery(
  params,
  allowedDepartments,
  allowedClassifications,
  maxPage = MAX_PAGE,
) {
  const deptId = params.get("deptId") ?? "0";
  const classificationId = params.get("ClassificationID") ?? "0";
  const searchTerm = (params.get("SearchTerm") ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const rawDate = (params.get("SDate") ?? "").replace(/\s+/g, " ").trim();
  const rawPage = params.get("PageNo") ?? "1";
  const page = Number(rawPage);

  if (
    !new Set(allowedDepartments).has(deptId) ||
    !new Set(allowedClassifications).has(classificationId)
  ) {
    return {
      ok: false,
      status: 400,
      message: "Invalid department or classification filter.",
    };
  }

  if (searchTerm.length > MAX_QUERY_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: "Search term must be 120 characters or fewer.",
    };
  }

  if (
    !/^\d{1,4}$/.test(rawPage) ||
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(maxPage) ||
    maxPage < 1 ||
    page > maxPage
  ) {
    return { ok: false, status: 400, message: "Invalid page number." };
  }

  const date = rawDate ? normalizePortalDate(rawDate) : "";
  if (date === null) {
    return {
      ok: false,
      status: 400,
      message: "Enter a valid date such as 27 Nov 2026.",
    };
  }

  return {
    ok: true,
    deptId,
    classificationId,
    searchTerm,
    date,
    page,
  };
}
