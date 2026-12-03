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

export const config = { maxDuration: 60 };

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

    const pageResult = await ingestOfficialGazettePage(
      fetch,
      claim.run.cursorPage,
    );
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
          cursorPage: claim.run.cursorPage,
        },
        { status: 502, headers: NO_STORE },
      );
    }

    const updated = await recordCronIngestionPage(
      runId,
      leaseStartedAt,
      pageResult.result,
    );
    return json(
      {
        status: updated.status,
        runId,
        pageProcessed: pageResult.result.page,
        nextPage: pageResult.result.nextPage,
        recordsSeen: updated.recordsSeen,
        recordsInserted: updated.recordsInserted,
        recordsUpdated: updated.recordsUpdated,
        recordsFailed: updated.recordsFailed,
      },
      { headers: NO_STORE },
    );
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
