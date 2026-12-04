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

test("prevents concurrent scheduled ingestion runs at the database level", () => {
  assert.match(schema, /uniqueIndex\("ingestion_runs_one_active_idx"\)/);
  assert.match(schema, /IN \('queued', 'running'\)/);
  assert.match(
    migration,
    /CREATE UNIQUE INDEX IF NOT EXISTS ingestion_runs_one_active_idx[\s\S]*WHERE status IN \('queued', 'running'\)/,
  );
});

test("persists inserted versus updated outcomes from atomic listing upserts", async () => {
  const repository = await readFile(
    new URL("../src/lib/server/db/gazette-repository.ts", import.meta.url),
    "utf8",
  );
  assert.match(repository, /inserted: sql<boolean>\x60\(xmax = 0\)\x60/);
});

test("records resumable ingestion cursors and row-level outcomes", async () => {
  const repository = await readFile(
    new URL("../src/lib/server/db/ingestion-repository.ts", import.meta.url),
    "utf8",
  );
  assert.match(repository, /getIngestionPageProgress\(pageResult\)/);
  assert.match(repository, /cursorPage: progress\.cursorPage/);
  assert.match(repository, /status: progress\.status/);
  assert.match(repository, /finishedAt: progress\.finished \?/);
  assert.match(repository, /attempts: sql/);
  assert.match(repository, /invalid-row:/);
});

test("fences stale-run recovery to the lease timestamp it observed", async () => {
  const repository = await readFile(
    new URL("../src/lib/server/db/ingestion-repository.ts", import.meta.url),
    "utf8",
  );

  assert.match(repository, /isIngestionLeaseStale\(run\.startedAt, now/);
  assert.match(repository, /eq\(ingestionRuns\.startedAt, run\.startedAt\)/);
  assert.match(repository, /isNull\(ingestionRuns\.startedAt\)/);
  assert.match(repository, /observedLeaseCondition/);
  assert.match(repository, /eq\(ingestionRuns\.triggerType, "cron"\)/);
  assert.match(
    repository,
    /Another Gazette ingestion run is active under a different trigger type/,
  );
});

test("fences page progress and retry release to the exact active lease", async () => {
  const repository = await readFile(
    new URL("../src/lib/server/db/ingestion-repository.ts", import.meta.url),
    "utf8",
  );
  const route = await readFile(
    new URL("../src/routes/api/cron/ingest/+server.ts", import.meta.url),
    "utf8",
  );

  assert.match(repository, /eq\(ingestionRuns\.startedAt, leaseStartedAt\)/);
  assert.match(repository, /if \(!activeLease\)/);
  assert.match(repository, /\.where\(leaseFilter\)[\s\S]*?\.returning\(\)/);
  assert.match(
    repository,
    /eq\(ingestionRuns\.status, "running"\)[\s\S]*?eq\(ingestionRuns\.startedAt, leaseStartedAt\)/,
  );
  assert.match(route, /leaseStartedAt = claim\.run\.startedAt/);
  assert.match(route, /recordCronIngestionPage\(\s*runId,\s*leaseStartedAt/);
  assert.match(route, /queueCronIngestionRetry\(\s*runId,\s*leaseStartedAt/);
});

test(
  "retries contended extraction claims and reports outstanding queue work",
  async () => {
    const repository = await readFile(
      new URL(
        "../src/lib/server/db/document-text-repository.ts",
        import.meta.url,
      ),
      "utf8",
    );
    const route = await readFile(
      new URL("../src/routes/api/cron/extract-text/+server.ts", import.meta.url),
      "utf8",
    );

    assert.match(repository, /MAX_EXTRACTION_CLAIM_ATTEMPTS = 3/);
    assert.match(repository, /if \(!claimed\) continue/);
    assert.match(
      repository,
      /orderBy\([\s\S]*?asc\(documentTextExtractions\.documentId\)/,
    );
    assert.match(
      repository,
      /export async function hasOutstandingGazetteTextExtractions\(\)/,
    );
    assert.match(
      repository,
      /eq\(documentTextExtractions\.status, "processing"\)/,
    );
    assert.match(route, /hasOutstandingGazetteTextExtractions/);
    assert.match(
      route,
      /status: hasOutstandingWork \? "pending" : "completed"/,
    );
    assert.match(
      route,
      /status: hasOutstandingWork \? 202 : 200/,
    );
  },
);
