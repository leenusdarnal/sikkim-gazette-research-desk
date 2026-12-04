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

  for (
    let attempt = 0;
    attempt < MAX_EXTRACTION_CLAIM_ATTEMPTS;
    attempt += 1
  ) {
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
  const database = getDatabase();

  if (pages.length > 0) {
    await database
      .insert(gazettePages)
      .values(
        pages.map((page) => ({
          documentId,
          pageNumber: page.pageNumber,
          extractionMethod: "pdf_text",
          extractedText: page.extractedText,
          characterCount: page.characterCount,
        })),
      )
      .onConflictDoUpdate({
        target: [
          gazettePages.documentId,
          gazettePages.pageNumber,
          gazettePages.extractionMethod,
        ],
        set: {
          extractedText: sql`excluded.extracted_text`,
          characterCount: sql`excluded.character_count`,
          extractedAt: new Date(),
        },
      });
  }

  const now = new Date();
  const [updated] = await database
    .update(documentTextExtractions)
    .set({
      status,
      pageCount,
      nextPage,
      pagesExtracted,
      charactersExtracted,
      startedAt: null,
      completedAt: ["completed", "needs_ocr", "truncated"].includes(status)
        ? now
        : null,
      updatedAt: now,
    })
    .where(
      and(
        eq(documentTextExtractions.documentId, documentId),
        eq(documentTextExtractions.status, "processing"),
        eq(documentTextExtractions.startedAt, leaseStartedAt),
      ),
    )
    .returning({ documentId: documentTextExtractions.documentId });

  if (!updated) {
    throw new Error(
      "The text extraction lease changed before progress was saved.",
    );
  }

  return updated;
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
