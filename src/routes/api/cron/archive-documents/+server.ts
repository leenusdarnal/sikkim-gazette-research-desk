import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

import { isAuthorizedCronRequest } from "#lib/cron-auth.js";
import { archiveGazettePdf } from "#lib/server/archive-document.js";
import { findNextGazetteRecordNeedingPdf } from "#lib/server/db/gazette-repository.js";

declare const process: { env: { CRON_SECRET?: string } };

const NO_STORE = { "Cache-Control": "no-store" };

export const config = { maxDuration: 60 };

/**
 * Archive one verified official Gazette PDF per authenticated invocation.
 * The operation is idempotent by PDF SHA-256 and record/document link.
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

  try {
    const record = await findNextGazetteRecordNeedingPdf();
    if (!record) {
      return json(
        { status: "completed", recordsArchived: 0, recordsRemaining: 0 },
        { headers: NO_STORE },
      );
    }

    const archived = await archiveGazettePdf(
      record.id,
      record.sourcePdfUrl,
      fetch,
    );

    return json(
      {
        status: "processed",
        recordsArchived: 1,
        recordId: record.id,
        title: record.title,
        documentId: archived.documentId,
        sha256: archived.sha256,
        byteSize: archived.byteSize,
        alreadyLinked: archived.alreadyLinked,
      },
      { headers: NO_STORE },
    );
  } catch {
    return json(
      {
        error:
          "Gazette PDF archiving failed. The record remains eligible for a safe retry.",
      },
      { status: 502, headers: NO_STORE },
    );
  }
};
