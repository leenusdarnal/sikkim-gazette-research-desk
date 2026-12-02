// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { getTableName } from "drizzle-orm";
import {
  gazettePages,
  gazetteRecordDocuments,
  gazetteRecords,
  gazetteRelations,
  ingestionRunRecords,
  ingestionRuns,
  sourceDocuments,
} from "../src/lib/server/db/schema.ts";

test("exports all tables required for the Gazette archive", () => {
  assert.deepEqual(
    [
      getTableName(gazetteRecords),
      getTableName(sourceDocuments),
      getTableName(gazetteRecordDocuments),
      getTableName(gazettePages),
      getTableName(ingestionRuns),
      getTableName(ingestionRunRecords),
      getTableName(gazetteRelations),
    ],
    [
      "gazette_records",
      "source_documents",
      "gazette_record_documents",
      "gazette_pages",
      "ingestion_runs",
      "ingestion_run_records",
      "gazette_relations",
    ],
  );
});

test("keeps record identity separate from PDF document identity", () => {
  assert.ok(gazetteRecords.identityKey);
  assert.ok(gazetteRecords.sourcePdfUrl);
  assert.ok(sourceDocuments.sha256);
  assert.ok(gazetteRecordDocuments.recordId);
  assert.ok(gazetteRecordDocuments.documentId);
});

test("preserves page-specific text and extraction metadata", () => {
  assert.ok(gazettePages.documentId);
  assert.ok(gazettePages.pageNumber);
  assert.ok(gazettePages.extractionMethod);
  assert.ok(gazettePages.extractedText);
  assert.ok(gazettePages.ocrConfidence);
});
