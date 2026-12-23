import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

import {
  runGazettePdfFingerprintBatch,
  summarizeGazettePdfFingerprintBatch,
} from "../src/lib/server/archive-document-worker.js";
import { GazettePdfSourceError } from "../src/lib/server/archive-document-errors.js";
import { createGazetteDocumentIdentity } from "../src/lib/server/document-identity.js";

const records = [
  {
    id: "record-bad",
    sourcePdfUrl: "https://sikkim.gov.in/uploads/Gazette/bad.pdf",
  },
  {
    id: "record-a",
    sourcePdfUrl: "https://sikkim.gov.in/uploads/Gazette/a.pdf",
  },
  {
    id: "record-b",
    sourcePdfUrl: "https://sikkim.gov.in/uploads/Gazette/b.pdf",
  },
];

test("a bad PDF does not block later records and remains retryable next invocation", async () => {
  const attempted = [];
  const result = await runGazettePdfFingerprintBatch({
    deadlineAt: 1000,
    now: () => 1,
    findNextRecord: async (excluded) =>
      records.find((record) => !excluded.includes(record.id)) ?? null,
    archiveRecord: async (record) => {
      attempted.push(record.id);
      if (record.id === "record-bad") {
        throw new GazettePdfSourceError("PDF_UNAVAILABLE_OR_INVALID");
      }
      return {
        documentId: "doc-" + record.id,
        sha256: "a".repeat(64),
        byteSize: 100,
        alreadyLinked: false,
      };
    },
  });
  assert.deepEqual(attempted, ["record-bad", "record-a", "record-b"]);
  assert.equal(result.status, "partial");
  assert.equal(result.recordsArchived, 2);
  assert.equal(result.recordsFailed, 1);
  assert.deepEqual(result.failures, [
    { recordId: "record-bad", code: "PDF_UNAVAILABLE_OR_INVALID" },
  ]);
  assert.equal(
    JSON.stringify(result).includes("private PDF error detail"),
    false,
  );
});

test("unexpected persistence errors abort the batch without being mislabeled as PDF failures", async () => {
  const attempted = [];
  await assert.rejects(
    runGazettePdfFingerprintBatch({
      deadlineAt: 1000,
      now: () => 1,
      findNextRecord: async (excluded) =>
        records.find((record) => !excluded.includes(record.id)) ?? null,
      archiveRecord: async (record) => {
        attempted.push(record.id);
        throw new Error("database connection unavailable");
      },
    }),
    /database connection unavailable/,
  );
  assert.deepEqual(attempted, ["record-bad"]);
});

test("returns partial when the execution budget expires with work remaining", async () => {
  let tick = 0;
  const result = await runGazettePdfFingerprintBatch({
    deadlineAt: 2,
    now: () => tick++,
    findNextRecord: async (excluded) =>
      records.find((record) => !excluded.includes(record.id)) ?? null,
    archiveRecord: async () => ({
      documentId: "doc-1",
      sha256: "b".repeat(64),
      byteSize: 20,
      alreadyLinked: false,
    }),
  });
  assert.equal(result.status, "partial");
  assert.equal(result.budgetExceeded, true);
  assert.equal(result.hasMoreRecords, true);
});

test("completes when the queue is exhausted", async () => {
  const result = await runGazettePdfFingerprintBatch({
    deadlineAt: 100,
    now: () => 1,
    findNextRecord: async () => null,
    archiveRecord: async () => {
      throw new Error("must not run");
    },
  });
  assert.equal(result.status, "completed");
  assert.equal(result.recordsProcessed, 0);
});

test("content-identical official PDFs share a SHA-256 identity", async () => {
  const bytes = Buffer.from("%PDF-1.7\nfixture");
  const first = await createGazetteDocumentIdentity(
    "https://sikkim.gov.in/uploads/Gazette/a.pdf",
    bytes,
  );
  const second = await createGazetteDocumentIdentity(
    "https://www.sikkim.gov.in/uploads/Gazette/renamed.pdf",
    bytes,
  );
  assert.equal(first.sha256, second.sha256);
  assert.equal(first.byteSize, second.byteSize);
});

test("document repository persists content deduplication and idempotent links", async () => {
  const source = await readFile(
    new URL("../src/lib/server/db/document-repository.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    source,
    /onConflictDoNothing\(\{ target: sourceDocuments\.sha256 \}\)/,
  );
  assert.match(source, /eq\(sourceDocuments\.sha256, identity\.sha256\)/);
  assert.match(
    source,
    /gazetteRecordDocuments\.recordId,[\s\S]*?gazetteRecordDocuments\.documentId,[\s\S]*?gazetteRecordDocuments\.relationshipType/,
  );
});


test("fingerprinting telemetry is aggregated and excludes record and source details", () => {
  const summary = summarizeGazettePdfFingerprintBatch({
    status: "partial",
    recordsProcessed: 3,
    recordsArchived: 2,
    recordsFailed: 1,
    hasMoreRecords: true,
    budgetExceeded: false,
    records: [
      {
        recordId: "private-record-id",
        documentId: "private-document-id",
        sha256: "c".repeat(64),
        sourcePdfUrl: "https://sikkim.gov.in/uploads/Gazette/private.pdf",
      },
    ],
    failures: [
      {
        recordId: "private-record-id",
        code: "PDF_TIMEOUT",
        message: "private upstream error detail",
      },
      {
        recordId: "another-private-record-id",
        code: "UNEXPECTED_SECRET_CODE",
      },
    ],
  });

  assert.deepEqual(summary, {
    status: "partial",
    recordsProcessed: 3,
    recordsArchived: 2,
    recordsFailed: 1,
    hasMoreRecords: true,
    budgetExceeded: false,
    failureCounts: {
      PDF_TIMEOUT: 1,
      UNKNOWN: 1,
    },
  });

  const serialized = JSON.stringify(summary);
  for (const privateValue of [
    "private-record-id",
    "private-document-id",
    "private.pdf",
    "private upstream error detail",
    "c".repeat(64),
    "UNEXPECTED_SECRET_CODE",
  ]) {
    assert.equal(serialized.includes(privateValue), false);
  }
});

test("fingerprinting telemetry rejects malformed batch summaries", () => {
  assert.throws(
    () =>
      summarizeGazettePdfFingerprintBatch({
        status: "failed",
        recordsProcessed: "3",
        recordsArchived: 2,
        recordsFailed: 1,
        failures: [],
      }),
    /result is invalid/,
  );
});
