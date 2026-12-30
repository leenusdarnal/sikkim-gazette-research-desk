const SORT_MODES = new Set(["newest", "oldest", "number", "title"]);

/**
 * Build a link from a live portal search to the indexed archive's global
 * database search. The indexed route applies filters and ordering before
 * pagination, unlike the official portal's current-page-only client sorting.
 *
 * @param {{
 *   query?: string;
 *   department?: string;
 *   classification?: string;
 *   date?: string;
 *   sort?: string;
 * }} [input]
 */
export function buildIndexedArchiveHref({
  query = "",
  department = "",
  classification = "",
  date = "",
  sort = "newest",
} = {}) {
  const params = new URLSearchParams();
  const normalizedQuery = String(query).replace(/\s+/g, " ").trim();
  const normalizedDepartment = String(department).trim();
  const normalizedClassification = String(classification).trim();
  const normalizedDate = String(date).trim();

  if (normalizedQuery) params.set("q", normalizedQuery);
  if (normalizedDepartment) params.set("department", normalizedDepartment);
  if (normalizedClassification) {
    params.set("classification", normalizedClassification);
  }
  if (normalizedDate) {
    params.set("dateFrom", normalizedDate);
    params.set("dateTo", normalizedDate);
  }

  params.set("page", "1");
  params.set("pageSize", "20");
  params.set("sort", SORT_MODES.has(sort) ? sort : "newest");
  return "/archive?" + params.toString();
}
