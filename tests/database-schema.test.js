// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const schema = await readFile(
  new URL("../src/lib/server/db/schema.ts", import.meta.url),
  "utf8",
);
const migration = await readFile(
  new URL("../database/migrations/0001_initial.sql", import.meta.url),
  "utf8",
);

test("defines every table required for the Gazette archive", () => {
  for (const table of [
    "gazette_records",
    "source_documents",
    "gazette_record_documents",
    "gazette_pages",
    "ingestion_runs",
    "ingestion_run_records",
    "gazette_relations",
  ]) {
    assert.match(schema, new RegExp(`pgTable\\(\\s*"${table}"`));
    assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
});

test("keeps Gazette listing identity separate from source PDF identity", () => {
  assert.match(schema, /identityKey: text\("identity_key"\)/);
  assert.match(schema, /sha256: char\("sha256", \{ length: 64 \}\)/);
  assert.match(schema, /recordId: uuid\("record_id"\)/);
  assert.match(schema, /documentId: uuid\("document_id"\)/);
});

test("preserves page-level text, extraction method and OCR confidence", () => {
  assert.match(schema, /pageNumber: integer\("page_number"\)/);
  assert.match(schema, /extractionMethod: text\("extraction_method"\)/);
  assert.match(schema, /extractedText: text\("extracted_text"\)/);
  assert.match(schema, /ocrConfidence: numeric\("ocr_confidence"/);
});

test("uses an atomic identity-key upsert for replay-safe Gazette ingestion", async () => {
  const repository = await readFile(
    new URL("../src/lib/server/db/gazette-repository.ts", import.meta.url),
    "utf8",
  );

  assert.match(repository, /\.onConflictDoUpdate\(/);
  assert.match(repository, /target: gazetteRecords\.identityKey/);
  assert.match(repository, /lastSeenAt: now/);
  assert.match(repository, /lastVerifiedAt: now/);
});

test("deduplicates source documents by SHA-256 and links records idempotently", async () => {
  const repository = await readFile(
    new URL("../src/lib/server/db/document-repository.ts", import.meta.url),
    "utf8",
  );

  assert.match(
    repository,
    /onConflictDoNothing\(\{ target: sourceDocuments\.sha256 \}\)/,
  );
  assert.match(repository, /relationshipType: "primary_pdf"/);
  assert.match(repository, /gazetteRecordDocuments\.relationshipType/);
});

test("adds full-text GIN indexes to Gazette metadata and page text", () => {
  assert.match(schema, /gazette_records_search_idx/);
  assert.match(schema, /gazette_pages_search_idx/);
  assert.match(migration, /USING gin/);
});
