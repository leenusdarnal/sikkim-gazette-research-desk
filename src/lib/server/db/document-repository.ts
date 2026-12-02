import { eq } from "drizzle-orm";

import {
  canonicalizeGazettePdfUrl,
  MAX_ARCHIVE_PDF_BYTES,
} from "../document-identity.js";
import { getDatabase } from "./index.js";
import { gazetteRecordDocuments, sourceDocuments } from "./schema.js";

export type GazetteDocumentIdentity = {
  canonicalPdfUrl: string;
  sha256: string;
  byteSize: number;
};

export type GazetteDocumentHeaders = {
  etag?: string | null;
  lastModified?: string | null;
};

/**
 * Deduplicate a source document by content hash and link it to its Gazette
 * listing. The two writes are independently idempotent: if linking fails
 * after document insertion, retrying reuses the same source-document row.
 */
export async function linkGazetteDocument(
  recordId: string,
  identity: GazetteDocumentIdentity,
  headers: GazetteDocumentHeaders = {},
): Promise<{ documentId: string; alreadyLinked: boolean }> {
  if (
    typeof recordId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      recordId,
    )
  ) {
    throw new Error("Gazette record identifier is invalid.");
  }

  const canonicalPdfUrl = canonicalizeGazettePdfUrl(identity.canonicalPdfUrl);
  if (!/^[0-9a-f]{64}$/.test(identity.sha256)) {
    throw new Error("Gazette PDF SHA-256 hash is invalid.");
  }
  if (
    !Number.isInteger(identity.byteSize) ||
    identity.byteSize < 1 ||
    identity.byteSize > MAX_ARCHIVE_PDF_BYTES
  ) {
    throw new Error("Gazette PDF byte size is outside the archive limit.");
  }

  for (const value of [headers.etag, headers.lastModified]) {
    if (value !== undefined && value !== null && value.length > 512) {
      throw new Error("Gazette PDF response metadata exceeds its limit.");
    }
  }

  const database = getDatabase();
  const now = new Date();
  const [inserted] = await database
    .insert(sourceDocuments)
    .values({
      sha256: identity.sha256,
      canonicalPdfUrl,
      byteSize: identity.byteSize,
      etag: headers.etag ?? null,
      lastModified: headers.lastModified ?? null,
      fetchedAt: now,
    })
    .onConflictDoNothing({ target: sourceDocuments.sha256 })
    .returning({ id: sourceDocuments.id });

  let documentId = inserted?.id;
  if (!documentId) {
    const [existing] = await database
      .select({ id: sourceDocuments.id })
      .from(sourceDocuments)
      .where(eq(sourceDocuments.sha256, identity.sha256))
      .limit(1);
    documentId = existing?.id;
  }

  if (!documentId) {
    throw new Error("Gazette source document could not be resolved.");
  }

  const [link] = await database
    .insert(gazetteRecordDocuments)
    .values({
      recordId,
      documentId,
      relationshipType: "primary_pdf",
    })
    .onConflictDoNothing({
      target: [
        gazetteRecordDocuments.recordId,
        gazetteRecordDocuments.documentId,
        gazetteRecordDocuments.relationshipType,
      ],
    })
    .returning({
      recordId: gazetteRecordDocuments.recordId,
      documentId: gazetteRecordDocuments.documentId,
    });

  return { documentId, alreadyLinked: !link };
}
