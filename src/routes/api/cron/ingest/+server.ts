import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

import { isAuthorizedCronRequest } from "#lib/cron-auth.js";
import { ingestOfficialGazettePage } from "#lib/server/ingestion.js";
import {
  claimCronIngestionRun,
  queueCronIngestionRetry,
  recordCronIngestionPage,
} from "#lib/server/db/ingestion-repository.js";

declare const process: { env: { CRON_SECRET?: string } };

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_PAGES_PER_RUN = 25;
const RUN_BUDGET_MS = 50_000;

export const config = { maxDuration: 60 };

/**
 * Ingest several official Gazette pages per scheduled invocation. Every page
 * is checkpointed under the same lease before the next page starts, and the
 * shared deadline preserves headroom under Vercel's 60-second function limit.
 */
export const GET: RequestHandler = async ({ request, fetch }) => {
  const secret = process.env.CRON_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return json(
      { error: "Gazette archive ingestion is not configured." },
      { status: 503, headers: NO_STORE },
    );
  }

  if (!isAuthorizedCronRequest(request.headers.get("authorization"), secret)) {
    return json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  let runId: string | undefined;
  let leaseStartedAt: Date | undefined;
  try {
    const claim = await claimCronIngestionRun();
    runId = claim.run.id;

    if (!claim.claimed) {
      return json(
        {
          status: "already-running",
          runId,
          cursorPage: claim.run.cursorPage,
        },
        { status: 202, headers: NO_STORE },
      );
    }

    if (!(claim.run.startedAt instanceof Date)) {
      throw new Error("The Gazette ingestion lease timestamp is missing.");
    }
    leaseStartedAt = claim.run.startedAt;

    const deadline = Date.now() + RUN_BUDGET_MS;
    let currentPage = claim.run.cursorPage;
    let pagesProcessed = 0;

    const totals = {
      recordsSeen: 0,
      recordsInserted: 0,
      recordsUpdated: 0,
      recordsFailed: 0,
    };

    for (let index = 0; index < MAX_PAGES_PER_RUN; index += 1) {
      if (Date.now() >= deadline) {
        await queueCronIngestionRetry(
          runId,
          leaseStartedAt,
          "The ingestion execution budget elapsed before another page could be processed.",
        );
        return json(
          {
            status: "queued",
            runId,
            pagesProcessed,
            nextPage: currentPage,
            ...totals,
          },
          { headers: NO_STORE },
        );
      }

      const pageResult = await ingestOfficialGazettePage(fetch, currentPage, {
        deadlineAt: deadline,
      });
      if (!pageResult.ok) {
        await queueCronIngestionRetry(
          runId,
          leaseStartedAt,
          "The official Gazette portal did not return a valid listing page.",
        );
        return json(
          {
            error: "The official Gazette portal is temporarily unavailable.",
            runId,
            pagesProcessed,
            nextPage: currentPage,
          },
          { status: 502, headers: NO_STORE },
        );
      }

      const result = pageResult.result;
      const hasRetryableFailures = result.results.some(
        (item) => item.status === "failed" && item.stage === "persistence",
      );
      const keepRunning =
        !hasRetryableFailures &&
        result.nextPage !== null &&
        index < MAX_PAGES_PER_RUN - 1 &&
        Date.now() < deadline;

      const updated = await recordCronIngestionPage(
        runId,
        leaseStartedAt,
        result,
        keepRunning,
      );

      pagesProcessed += 1;
      totals.recordsSeen += result.recordsSeen;
      totals.recordsInserted += result.results.filter(
        (item) => item.operation === "inserted",
      ).length;
      totals.recordsUpdated += result.results.filter(
        (item) => item.operation === "updated",
      ).length;
      totals.recordsFailed += result.recordsFailed;

      if (!keepRunning) {
        return json(
          {
            status: updated.status,
            runId,
            pagesProcessed,
            pageProcessed: result.page,
            nextPage:
              updated.status === "completed" || updated.status === "partial"
                ? null
                : updated.cursorPage,
            recordsSeen: updated.recordsSeen,
            recordsInserted: updated.recordsInserted,
            recordsUpdated: updated.recordsUpdated,
            recordsFailed: updated.recordsFailed,
            batch: totals,
          },
          { headers: NO_STORE },
        );
      }

      currentPage = updated.cursorPage;
    }

    throw new Error("The Gazette ingestion batch ended unexpectedly.");
  } catch {
    if (runId && leaseStartedAt) {
      try {
        await queueCronIngestionRetry(
          runId,
          leaseStartedAt,
          "The ingestion attempt could not be completed and will be retried.",
        );
      } catch {
        // Keep the public error generic if the database is unavailable.
      }
    }
    return json(
      {
        error:
          "Gazette archive ingestion failed. Check server configuration and runtime logs.",
        runId,
      },
      { status: 503, headers: NO_STORE },
    );
  }
};
