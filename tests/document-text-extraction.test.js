// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

const [schema, migration, repository, route, search] = await Promise.all([
  read("../src/lib/server/db/schema.ts"),
  read("../database/migrations/0002_document_text_extractions.sql"),
  read("../src/lib/server/db/document-text-repository.ts"),
  read("../src/routes/api/cron/extract-text/+server.ts"),
  read("../src/lib/server/db/search-repository.ts"),
]);

test("migration 0002 creates and seeds resumable extraction state", () => {
  assert.match(
    migration,
    /CREATE TABLE IF NOT EXISTS document_text_extractions/,
  );
  assert.match(
    migration,
    /REFERENCES source_documents\\(id\\) ON DELETE CASCADE/,
  );
  assert.match(
    migration,
    /status IN \\('pending', 'processing', 'completed', 'needs_ocr', 'truncated'\\)/,
  );
  assert.match(
    migration,
    /ON document_text_extractions \\(status, updated_at\\)/,
  );
  assert.match(
    migration,
    /INSERT INTO document_text_extractions \\(document_id\\)[\\s\\S]*FROM source_documents[\\s\\S]*ON CONFLICT \\(document_id\\) DO NOTHING/,
  );
  assert.match(schema, /pgTable\\([\\s\\S]*?"document_text_extractions"/);
});

test("extraction claims one document with a stale-lease recovery window", () => {
  assert.match(repository, /STALE_EXTRACTION_LEASE_MS = 10 \\* 60 \\* 1000/);
  assert.match(repository, /\\.limit\\(1\\)/);
  assert.match(repository, /status: "processing"/);
  assert.match(
    repository,
    /eq\\(documentTextExtractions\\.startedAt, candidate\\.startedAt\\)/,
  );
});

test(
  "page writes are idempotent and progress is fenced to the active lease",
  () => {
    assert.match(repository, /\\.onConflictDoUpdate\\(/);
    assert.match(
      repository,
      /target: \\[\\s\\S]*?gazettePages\\.documentId[\\s\\S]*?gazettePages\\.pageNumber[\\s\\S]*?gazettePages\\.extractionMethod/,
    );
    assert.match(
      repository,
      /eq\\(documentTextExtractions\\.startedAt, leaseStartedAt\\)/,
    );
    assert.match(
      repository,
      /The text extraction lease changed before progress was saved/,
    );
    assert.match(repository, /releaseGazetteTextExtractionLease/);
  },
);

test(
  "cron extraction is authenticated, bounded and processes one PDF per call",
  () => {
    assert.match(route, /isAuthorizedCronRequest/);
    assert.match(route, /maxDuration: 60/);
    assert.match(route, /claimNextGazetteDocumentTextExtraction\\(\\)/);
    assert.match(route, /GAZETTE_TEXT_PAGES_PER_RUN/);
    assert.match(route, /MAX_GAZETTE_TEXT_PAGES/);
    assert.match(route, /MAX_GAZETTE_TEXT_CHARACTERS/);
    assert.match(route, /releaseGazetteTextExtractionLease\\(/);
    assert.match(route, /Cache-Control/);
    assert.doesNotMatch(route, /while\\s*\\(/);
  },
);

test("page-level extracted text participates in Gazette full-text search", () => {
  assert.match(search, /archive_page\\.search_vector @@/);
  assert.match(search, /ts_headline\\(/);
  assert.match(search, /matchedPage/);
});
