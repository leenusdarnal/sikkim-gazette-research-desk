import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

import { isAuthorizedCronRequest } from "#lib/cron-auth.js";
import { archiveGazettePdf } from "#lib/server/archive-document.js";
import {
  runGazettePdfFingerprintBatch,
  summarizeGazettePdfFingerprintBatch,
} from "#lib/server/archive-document-worker.js";
import { findNextGazetteRecordNeedingPdf } from "#lib/server/db/gazette-repository.js";

declare const process: { env: { CRON_SECRET?: string } };

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_DOCUMENTS_PER_RUN = 100;
const RUN_BUDGET_MS = 50_000;
const REQUEST_TIMEOUT_MS = 10_000;

export const config = { maxDuration: 60 };

/**
 * Fingerprint official PDFs in bounded batches. An unavailable or invalid PDF
 * is reported for retry but does not block later Gazette records.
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

  try {
    const result = await runGazettePdfFingerprintBatch({
      findNextRecord: findNextGazetteRecordNeedingPdf,
      archiveRecord: (record) =>
        archiveGazettePdf(record.id, record.sourcePdfUrl, boundedFetch),
      deadlineAt: deadline,
      maxDocuments: MAX_DOCUMENTS_PER_RUN,
    });
    console.info(
      "gazette_pdf_fingerprinting_batch",
      summarizeGazettePdfFingerprintBatch(result),
    );
    return json(result, { headers: NO_STORE });
  } catch (cause) {
    console.error("gazette_pdf_fingerprinting_failed", {
      errorCategory:
        cause instanceof Error ? "internal_error" : "unknown_error",
    });
    return json(
      {
        status: "failed",
        error:
          "Gazette PDF fingerprinting could not continue. Unlinked records remain eligible for a safe retry.",
      },
      { status: 502, headers: NO_STORE },
    );
  }
};
