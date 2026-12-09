import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

import { isAuthorizedCronRequest } from "#lib/cron-auth.js";
import { archiveGazettePdf } from "#lib/server/archive-document.js";
import { findNextGazetteRecordNeedingPdf } from "#lib/server/db/gazette-repository.js";

declare const process: { env: { CRON_SECRET?: string } };

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_DOCUMENTS_PER_RUN = 100;
const RUN_BUDGET_MS = 50_000;
const REQUEST_TIMEOUT_MS = 10_000;

export const config = { maxDuration: 60 };

/**
 * Fingerprint up to one hundred verified official Gazette PDFs sequentially.
 * A shared deadline leaves execution headroom under Vercel's 60-second limit.
 * PDF bytes are discarded after SHA-256 identity and link persistence.
 */
export const GET: RequestHandler = async ({ fetch, request }) => {
  const secret = process.env.CRON_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return json(
      { error: "Gazette document archiving is not configured." },
      { status: 503, headers: NO_STORE },
    );
  }

  if (!isAuthorizedCronRequest(request.headers.get("authorization"), secret)) {
    return json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const deadline = Date.now() + RUN_BUDGET_MS;
  const boundedFetch: typeof fetch = (input, init = {}) => {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      throw new DOMException(
        "Fingerprint run time budget exhausted.",
        "TimeoutError",
      );
    }

    const deadlineSignal = AbortSignal.timeout(
      Math.min(remainingMs, REQUEST_TIMEOUT_MS),
    );
    const signal = init.signal
      ? AbortSignal.any([init.signal, deadlineSignal])
      : deadlineSignal;

    return fetch(input, { ...init, signal });
  };

  const archivedRecords: Array<{
    recordId: string;
    documentId: string;
    sha256: string;
    byteSize: number;
    alreadyLinked: boolean;
  }> = [];

  try {
    for (let index = 0; index < MAX_DOCUMENTS_PER_RUN; index += 1) {
      if (Date.now() >= deadline) break;

      const record = await findNextGazetteRecordNeedingPdf();
      if (!record) {
        return json(
          {
            status: "completed",
            recordsArchived: archivedRecords.length,
            records: archivedRecords,
          },
          { headers: NO_STORE },
        );
      }

      const archived = await archiveGazettePdf(
        record.id,
        record.sourcePdfUrl,
        boundedFetch,
      );

      archivedRecords.push({
        recordId: record.id,
        documentId: archived.documentId,
        sha256: archived.sha256,
        byteSize: archived.byteSize,
        alreadyLinked: archived.alreadyLinked,
      });
    }

    return json(
      {
        status: Date.now() >= deadline ? "partial" : "processed",
        recordsArchived: archivedRecords.length,
        limit: MAX_DOCUMENTS_PER_RUN,
        records: archivedRecords,
      },
      { headers: NO_STORE },
    );
  } catch {
    if (archivedRecords.length > 0) {
      return json(
        {
          status: "partial",
          recordsArchived: archivedRecords.length,
          limit: MAX_DOCUMENTS_PER_RUN,
          records: archivedRecords,
        },
        { headers: NO_STORE },
      );
    }

    return json(
      {
        error:
          "Gazette PDF archiving failed. The record remains eligible for a safe retry.",
      },
      { status: 502, headers: NO_STORE },
    );
  }
};
