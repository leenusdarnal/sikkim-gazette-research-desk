import { and, asc, eq, isNull, lt, or, sql } from "drizzle-orm";

import { getDatabase } from "./index.js";
import {
  documentTextExtractions,
  gazettePages,
  sourceDocuments,
} from "./schema.js";

const STALE_EXTRACTION_LEASE_MS = 10 * 60 * 1000;

type ExtractionPage = {
  pageNumber: number;
  extractedText: string;
  characterCount: number;
};

type SaveExtractionBatchInput = {
  documentId: string;
  leaseStartedAt: Date;
  pages: ExtractionPage[];
  pageCount: number;
  nextPage: number;
  pagesExtracted: number;
  charactersExtracted: number;
  status: "pending" | "completed" | "needs_ocr" | "truncated";
};

/**
 * Seed extraction work for all archived PDFs, then claim one item using a
 * compare-and-set lease. If another request wins the same candidate, retry
 * the selection so this request can claim the next queued document instead
 * of incorrectly reporting an empty queue. A crashed request is reclaimable
 * after ten minutes.
 */
const MAX_EXTRACTION_CLAIM_ATTEMPTS = 3;

export async function claimNextGazetteDocumentTextExtraction(now = new Date()) {
  const database = getDatabase();

  await database.execute(sql`
    INSERT INTO document_text_extractions (document_id)
    SELECT id FROM source_documents
    ON CONFLICT (document_id) DO NOTHING
  `);

  const staleBefore = new Date(now.getTime() - STALE_EXTRACTION_LEASE_MS);

  for (let attempt = 0; attempt < MAX_EXTRACTION_CLAIM_ATTEMPTS; attempt += 1) {
    const [candidate] = await database
      .select({
        documentId: documentTextExtractions.documentId,
        canonicalPdfUrl: sourceDocuments.canonicalPdfUrl,
        status: documentTextExtractions.status,
        pageCount: documentTextExtractions.pageCount,
        nextPage: documentTextExtractions.nextPage,
        pagesExtracted: documentTextExtractions.pagesExtracted,
        charactersExtracted: documentTextExtractions.charactersExtracted,
        startedAt: documentTextExtractions.startedAt,
      })
      .from(documentTextExtractions)
      .innerJoin(
        sourceDocuments,
        eq(sourceDocuments.id, documentTextExtractions.documentId),
      )
      .where(
        or(
          eq(documentTextExtractions.status, "pending"),
          and(
            eq(documentTextExtractions.status, "processing"),
            or(
              lt(documentTextExtractions.startedAt, staleBefore),
              isNull(documentTextExtractions.startedAt),
            ),
          ),
        ),
      )
      .orderBy(
        asc(documentTextExtractions.updatedAt),
        asc(documentTextExtractions.documentId),
      )
      .limit(1);

    if (!candidate) return null;

    const observedLease =
      candidate.status === "pending"
        ? eq(documentTextExtractions.status, "pending")
        : and(
            eq(documentTextExtractions.status, "processing"),
            candidate.startedAt
              ? eq(documentTextExtractions.startedAt, candidate.startedAt)
              : isNull(documentTextExtractions.startedAt),
          );

    const [claimed] = await database
      .update(documentTextExtractions)
      .set({
        status: "processing",
        startedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(documentTextExtractions.documentId, candidate.documentId),
          observedLease,
        ),
      )
      .returning({ documentId: documentTextExtractions.documentId });

    if (!claimed) continue;

    return { ...candidate, leaseStartedAt: now };
  }

  return null;
}

/**
 * Distinguish a genuinely empty queue from work that is pending or currently
 * leased by another request after a bounded number of claim retries.
 */
export async function hasOutstandingGazetteTextExtractions() {
  const [remaining] = await getDatabase()
    .select({ documentId: documentTextExtractions.documentId })
    .from(documentTextExtractions)
    .where(
      or(
        eq(documentTextExtractions.status, "pending"),
        eq(documentTextExtractions.status, "processing"),
      ),
    )
    .limit(1);

  return Boolean(remaining);
}

/**
 * Upsert page text before advancing the cursor. If progress persistence fails,
 * the next attempt safely overwrites the same document/page/method rows.
 */
export async function saveGazetteTextExtractionBatch({
  documentId,
  leaseStartedAt,
  pages,
  pageCount,
  nextPage,
  pagesExtracted,
  charactersExtracted,
  status,
}: SaveExtractionBatchInput) {
  if (
    !Array.isArray(pages) ||
    pages.length > 20 ||
    pages.some(
      (page) =>
        !page ||
        typeof page !== "object" ||
        !Number.isSafeInteger(page.pageNumber) ||
        page.pageNumber < 1 ||
        typeof page.extractedText !== "string" ||
        !Number.isSafeInteger(page.characterCount) ||
        page.characterCount !== page.extractedText.length ||
        page.characterCount < 0,
    )
  ) {
    throw new Error("The Gazette extraction page batch is invalid.");
  }

  const pageNumbers = new Set(pages.map((page) => page.pageNumber));
  const batchCharacters = pages.reduce(
    (total, page) => total + page.characterCount,
    0,
  );

  if (
    !Number.isSafeInteger(pageCount) ||
    pageCount < 1 ||
    !Number.isSafeInteger(nextPage) ||
    nextPage < 1 ||
    nextPage > pageCount + 1 ||
    !Number.isSafeInteger(pagesExtracted) ||
    pagesExtracted < pages.length ||
    !Number.isSafeInteger(charactersExtracted) ||
    charactersExtracted < batchCharacters ||
    pageNumbers.size !== pages.length ||
    pages.some(
      (page, index) =>
        page.pageNumber > pageCount ||
        page.pageNumber !== nextPage - pages.length + index,
    )
  ) {
    throw new Error("The Gazette extraction progress values are invalid.");
  }

  const database = getDatabase();
  const now = new Date();
  const pageRows = JSON.stringify(
    pages.map((page) => ({
      page_number: page.pageNumber,
      extracted_text: page.extractedText,
      character_count: page.characterCount,
    })),
  );

  // Neon HTTP does not provide interactive transactions. Keep lease
  // validation, page upserts and cursor advancement in one PostgreSQL
  // statement. The row lock prevents a stale worker from writing after a
  // replacement worker has reclaimed the lease.
  const result = await database.execute(sql`
    WITH owned_lease AS MATERIALIZED (
      SELECT document_id
      FROM document_text_extractions
      WHERE document_id = ${documentId}::uuid
        AND status = 'processing'
        AND started_at = ${leaseStartedAt}
      FOR UPDATE
    ),
    page_input AS MATERIALIZED (
      SELECT page_number, extracted_text, character_count
      FROM jsonb_to_recordset(${pageRows}::jsonb) AS page(
        page_number integer,
        extracted_text text,
        character_count integer
      )
    ),
    valid_progress AS MATERIALIZED (
      SELECT document_id
      FROM document_text_extractions
      WHERE document_id = ${documentId}::uuid
        AND EXISTS (SELECT 1 FROM owned_lease)
        AND next_page + (SELECT count(*) FROM page_input) = ${nextPage}
        AND pages_extracted + (SELECT count(*) FROM page_input) =
            ${pagesExtracted}
        AND characters_extracted + COALESCE(
          (SELECT sum(character_count) FROM page_input),
          0
        ) = ${charactersExtracted}
        AND (page_count IS NULL OR page_count = ${pageCount})
    ),
    upserted_pages AS (
      INSERT INTO gazette_pages (
        document_id,
        page_number,
        extraction_method,
        extracted_text,
        character_count
      )
      SELECT
        ${documentId}::uuid,
        page_input.page_number,
        'pdf_text',
        page_input.extracted_text,
        page_input.character_count
      FROM page_input
      WHERE EXISTS (SELECT 1 FROM valid_progress)
      ON CONFLICT (document_id, page_number, extraction_method)
      DO UPDATE SET
        extracted_text = EXCLUDED.extracted_text,
        character_count = EXCLUDED.character_count,
        extracted_at = ${now}
      RETURNING id
    ),
    saved_progress AS (
      UPDATE document_text_extractions
      SET
        status = ${status},
        page_count = ${pageCount},
        next_page = ${nextPage},
        pages_extracted = ${pagesExtracted},
        characters_extracted = ${charactersExtracted},
        started_at = NULL,
        completed_at = ${["completed", "needs_ocr", "truncated"].includes(status) ? now : null},
        updated_at = ${now}
      WHERE document_id = ${documentId}::uuid
        AND EXISTS (SELECT 1 FROM owned_lease)
        AND EXISTS (SELECT 1 FROM valid_progress)
        AND (SELECT count(*) FROM upserted_pages) =
            (SELECT count(*) FROM page_input)
        AND next_page + (SELECT count(*) FROM page_input) = ${nextPage}
        AND pages_extracted + (SELECT count(*) FROM page_input) =
            ${pagesExtracted}
        AND characters_extracted + COALESCE(
          (SELECT sum(character_count) FROM page_input),
          0
        ) = ${charactersExtracted}
        AND (page_count IS NULL OR page_count = ${pageCount})
      RETURNING document_id
    )
    SELECT
      (SELECT count(*)::int FROM saved_progress) AS saved_count,
      (SELECT count(*)::int FROM upserted_pages) AS pages_written
  `);

  const row = result.rows[0] as
    | { saved_count: number | string; pages_written: number | string }
    | undefined;
  if (Number(row?.saved_count ?? 0) !== 1) {
    throw new Error(
      "The text extraction lease changed before progress was saved.",
    );
  }

  return {
    documentId,
    pagesWritten: Number(row?.pages_written ?? 0),
  };
}

/** Release only this invocation's lease after a retryable processing failure. */
export async function releaseGazetteTextExtractionLease(
  documentId: string,
  leaseStartedAt: Date,
) {
  const [updated] = await getDatabase()
    .update(documentTextExtractions)
    .set({
      status: "pending",
      startedAt: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(documentTextExtractions.documentId, documentId),
        eq(documentTextExtractions.status, "processing"),
        eq(documentTextExtractions.startedAt, leaseStartedAt),
      ),
    )
    .returning({ documentId: documentTextExtractions.documentId });

  return Boolean(updated);
}
