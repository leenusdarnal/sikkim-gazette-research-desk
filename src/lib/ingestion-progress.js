/**
 * Decide whether an ingestion page can advance its cursor.
 * For non-final pages, cursorPage is the next page to request, not the page
 * just processed. Validation failures are permanent for this source row;
 * persistence failures are retried by keeping the current page as the cursor.
 * @param {{ page: number; nextPage: number | null; results: Array<{ status: string; stage?: string }> }} pageResult
 * @param {{ keepRunning?: boolean; priorPermanentFailures?: boolean }} [options]
 * @returns {{ status: "queued" | "running" | "partial" | "completed"; cursorPage: number; finished: boolean }}
 */
export function getIngestionPageProgress(
  pageResult,
  { keepRunning = false, priorPermanentFailures = false } = {},
) {
  const hasRetryableFailures = pageResult.results.some(
    (result) => result.status === "failed" && result.stage === "persistence",
  );
  const hasPermanentFailures =
    priorPermanentFailures ||
    pageResult.results.some(
      (result) => result.status === "failed" && result.stage === "validation",
    );

  if (hasRetryableFailures) {
    return {
      status: "queued",
      cursorPage: pageResult.page,
      finished: false,
    };
  }
  if (pageResult.nextPage !== null) {
    return {
      status: keepRunning ? "running" : "queued",
      cursorPage: pageResult.nextPage,
      finished: false,
    };
  }
  return {
    status: hasPermanentFailures ? "partial" : "completed",
    cursorPage: pageResult.page,
    finished: true,
  };
}
