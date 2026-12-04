import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

import { isAuthorizedCronRequest } from "#lib/cron-auth.js";
import { fetchVerifiedGazettePdf } from "#lib/server/archive-document.js";
import {
  claimNextGazetteDocumentTextExtraction,
  hasOutstandingGazetteTextExtractions,
  releaseGazetteTextExtractionLease,
  saveGazetteTextExtractionBatch,
} from "#lib/server/db/document-text-repository.js";
import {
  extractGazettePdfTextPages,
  GAZETTE_TEXT_CHARACTERS_PER_RUN,
  GAZETTE_TEXT_PAGES_PER_RUN,
  MAX_GAZETTE_TEXT_CHARACTERS,
  MAX_GAZETTE_TEXT_PAGES,
} from "#lib/server/pdf-text-extractor.js";

declare const process: { env: { CRON_SECRET?: string } };

const NO_STORE = { "Cache-Control": "no-store" };

export const config = { maxDuration: 60 };

/**
 * Extract selectable text from one previously archived Gazette PDF.
 * Each request processes at most ten pages and is safe to retry.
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

  const claim = await claimNextGazetteDocumentTextExtraction();
  if (!claim) {
    const hasOutstandingWork = await hasOutstandingGazetteTextExtractions();
    return json(
      {
        status: hasOutstandingWork ? "pending" : "completed",
        documentsProcessed: 0,
      },
      {
        status: hasOutstandingWork ? 202 : 200,
        headers: NO_STORE,
      },
    );
  }

  try {
    const verified = await fetchVerifiedGazettePdf(
      claim.canonicalPdfUrl,
      fetch,
    );
    const remainingDocumentCharacters =
      MAX_GAZETTE_TEXT_CHARACTERS - claim.charactersExtracted;

    if (remainingDocumentCharacters <= 0) {
      await saveGazetteTextExtractionBatch({
        documentId: claim.documentId,
        leaseStartedAt: claim.leaseStartedAt,
        pages: [],
        pageCount: claim.pageCount ?? 1,
        nextPage: claim.nextPage,
        pagesExtracted: claim.pagesExtracted,
        charactersExtracted: claim.charactersExtracted,
        status: "truncated",
      });
      return json(
        {
          status: "processed",
          extractionStatus: "truncated",
          documentId: claim.documentId,
          pagesProcessed: 0,
          charactersExtracted: claim.charactersExtracted,
        },
        { headers: NO_STORE },
      );
    }

    if (claim.nextPage > MAX_GAZETTE_TEXT_PAGES) {
      await saveGazetteTextExtractionBatch({
        documentId: claim.documentId,
        leaseStartedAt: claim.leaseStartedAt,
        pages: [],
        pageCount: claim.pageCount ?? MAX_GAZETTE_TEXT_PAGES + 1,
        nextPage: claim.nextPage,
        pagesExtracted: claim.pagesExtracted,
        charactersExtracted: claim.charactersExtracted,
        status: "truncated",
      });
      return json(
        {
          status: "processed",
          extractionStatus: "truncated",
          documentId: claim.documentId,
          pagesProcessed: 0,
          charactersExtracted: claim.charactersExtracted,
        },
        { headers: NO_STORE },
      );
    }

    const batch = await extractGazettePdfTextPages(verified.bytes, {
      startPage: claim.nextPage,
      maxPages: Math.min(
        GAZETTE_TEXT_PAGES_PER_RUN,
        MAX_GAZETTE_TEXT_PAGES - claim.nextPage + 1,
      ),
      maxCharacters: Math.min(
        GAZETTE_TEXT_CHARACTERS_PER_RUN,
        remainingDocumentCharacters,
      ),
    });

    const charactersExtracted =
      claim.charactersExtracted + batch.totalCharacters;
    const pagesExtracted = claim.pagesExtracted + batch.pages.length;
    const morePagesRemain = batch.nextPage <= batch.pageCount;
    const hitDocumentLimit =
      batch.characterLimitReached ||
      (charactersExtracted >= MAX_GAZETTE_TEXT_CHARACTERS && morePagesRemain);
    const reachedPageLimit =
      batch.nextPage > MAX_GAZETTE_TEXT_PAGES &&
      batch.pageCount > MAX_GAZETTE_TEXT_PAGES;

    const extractionStatus =
      hitDocumentLimit || reachedPageLimit
        ? "truncated"
        : morePagesRemain
          ? "pending"
          : charactersExtracted > 0
            ? "completed"
            : "needs_ocr";

    await saveGazetteTextExtractionBatch({
      documentId: claim.documentId,
      leaseStartedAt: claim.leaseStartedAt,
      pages: batch.pages,
      pageCount: batch.pageCount,
      nextPage: batch.nextPage,
      pagesExtracted,
      charactersExtracted,
      status: extractionStatus,
    });

    return json(
      {
        status: "processed",
        extractionStatus,
        documentId: claim.documentId,
        pagesProcessed: batch.pages.length,
        pagesExtracted,
        pageCount: batch.pageCount,
        nextPage: batch.nextPage,
        charactersExtracted,
        maxPagesPerRequest: GAZETTE_TEXT_PAGES_PER_RUN,
      },
      { headers: NO_STORE },
    );
  } catch {
    try {
      await releaseGazetteTextExtractionLease(
        claim.documentId,
        claim.leaseStartedAt,
      );
    } catch {
      // Keep the public response generic and allow stale-lease recovery.
    }

    return json(
      {
        error:
          "Gazette text extraction failed. The document remains eligible for a safe retry.",
      },
      { status: 502, headers: NO_STORE },
    );
  }
};
