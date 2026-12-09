import { handleGazetteListRequest } from "#lib/gazette-api.js";
import { ingestGazettePage } from "#lib/archive-ingestion.js";
import { classifications, departments } from "#lib/gazette-options.ts";
import { persistGazetteRecord } from "./db/gazette-repository.js";

const allowedDepartments = departments.map((department) => department.id);
const allowedClassifications = classifications.map(
  (classification) => classification.id,
);
const MAX_INGESTION_PAGE = 2000;
const INGESTION_REQUEST_TIMEOUT_MS = 10_000;

/**
 * Fetch and persist one bounded page from the official Gazette portal.
 * The API handler supplies the same query validation, host restrictions,
 * response caps and parser used by the public search route.
 */
export type PortalIngestionResult =
  | { ok: false; status: number }
  | {
      ok: true;
      result: Awaited<ReturnType<typeof ingestGazettePage>>;
    };

export async function ingestOfficialGazettePage(
  fetchImpl: typeof fetch,
  page: number,
  options: { deadlineAt?: number } = {},
): Promise<PortalIngestionResult> {
  const url = new URL("https://gazette-desk.internal/api/gazettes");
  url.searchParams.set("deptId", "0");
  url.searchParams.set("ClassificationID", "0");
  url.searchParams.set("SearchTerm", "");
  url.searchParams.set("SDate", "");
  url.searchParams.set("PageNo", String(page));

  const response = await handleGazetteListRequest({
    url,
    fetchImpl,
    allowedDepartments,
    allowedClassifications,
    maxPage: MAX_INGESTION_PAGE,
    maxAttempts: 1,
    requestTimeoutMs: INGESTION_REQUEST_TIMEOUT_MS,
    deadlineAt: options.deadlineAt ?? null,
  });
  const body = await response.json();

  if (!response.ok) {
    return {
      ok: false as const,
      status: response.status,
    };
  }
  if (!Array.isArray(body.records) || typeof body.hasNextPage !== "boolean") {
    return {
      ok: false,
      status: 502,
    };
  }

  const result = await ingestGazettePage(body.records, {
    page,
    hasNextPage: body.hasNextPage,
    maxRecords: 10,
    persistRecord: persistGazetteRecord,
  });

  return { ok: true as const, result };
}
