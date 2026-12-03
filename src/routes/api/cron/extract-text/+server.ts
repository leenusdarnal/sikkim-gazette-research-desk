import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

import { isAuthorizedCronRequest } from "#lib/cron-auth.js";
import { extractGazetteDocumentText } from "#lib/server/extract-document-text.js";
import { findNextGazetteDocumentNeedingText } from "#lib/server/db/document-repository.js";

declare const process: { env: { CRON_SECRET?: string } };

const NO_STORE = { "Cache-Control": "no-store" };

export const config = { maxDuration: 60 };

/**
 * Extract searchable text from at most one archived PDF per authenticated
 * invocation. Scanned pages are recorded with empty text for later OCR review.
 */
export const GET: RequestHandler = async ({ fetch, request }) => {
  const secret = process.env.CRON_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return json(
      { error: "Gazette text extraction is not configured." },
      { status: 503, headers: NO_STORE },
    );
  }

  if (!isAuthorizedCronRequest(request.headers.get("authorization"), secret)) {
    return json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  try {
    const document = await findNextGazetteDocumentNeedingText();
    if (!document) {
      return json(
        { status: "completed", documentsProcessed: 0 },
        { headers: NO_STORE },
      );
    }

    const result = await extractGazetteDocumentText(
      document.documentId,
      document.canonicalPdfUrl,
      fetch,
    );

    return json(
      {
        status: "processed",
        documentsProcessed: 1,
        documentId: result.documentId,
        pagesProcessed: result.pagesProcessed,
        totalPages: result.totalPages,
        pagesWithText: result.pagesWithText,
        pagesWithoutText: result.pagesWithoutText,
        charactersExtracted: result.charactersExtracted,
        truncated: result.truncated,
      },
      { headers: NO_STORE },
    );
  } catch {
    return json(
      {
        error:
          "Gazette PDF text extraction failed. The document remains eligible for a safe retry.",
      },
      { status: 502, headers: NO_STORE },
    );
  }
};
