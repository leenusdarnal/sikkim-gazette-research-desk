import assert from "node:assert/strict";
import test from "node:test";

import {
  formatArchiveAudit,
  summarizeArchiveAudit,
} from "../scripts/archive-audit-core.mjs";

test("summarizes a clean metadata-only archive", () => {
  const report = summarizeArchiveAudit(
    {
      counts: {
        recordCount: 12,
        documentCount: 12,
        primaryLinkCount: 12,
        missingPrimaryCount: 0,
      },
      latestRun: {
        status: "completed",
        cursorPage: 1201,
        recordsSeen: 12010,
        recordsInserted: 12010,
        recordsUpdated: 0,
        recordsFailed: 0,
      },
    },
    { generatedAt: "2026-12-09T00:00:00.000Z" },
  );

  assert.equal(report.passed, true);
  assert.equal(report.counts.records, 12);
  assert.equal(report.warnings.length, 0);
});

test("reports incomplete PDF coverage and duplicate/orphan metadata as warnings", () => {
  const report = summarizeArchiveAudit({
    counts: {
      recordCount: 80,
      documentCount: 1,
      primaryLinkCount: 1,
      missingPrimaryCount: 79,
    },
    orphanDocuments: [{ id: "orphan" }],
    duplicateUrls: [
      {
        value: "https://www.sikkim.gov.in/uploads/Gazette/a.pdf",
        occurrences: 2,
      },
    ],
    duplicateHashes: [{ value: "a".repeat(64), occurrences: 2 }],
    latestRun: {
      status: "queued",
      cursorPage: 9,
      createdAt: "2026-12-09T00:00:00Z",
    },
  });

  assert.equal(report.passed, true);
  assert.deepEqual(
    report.warnings.map((warning) => warning.code),
    [
      "MISSING_PRIMARY_PDF",
      "ORPHAN_DOCUMENT",
      "DUPLICATE_CANONICAL_URL",
      "DUPLICATE_SHA256",
      "ACTIVE_INGESTION_RUN",
    ],
  );
});

test("invalid document metadata is an integrity error", () => {
  const report = summarizeArchiveAudit({
    counts: {
      recordCount: 1,
      documentCount: 1,
      primaryLinkCount: 1,
      missingPrimaryCount: 0,
    },
    invalidDocuments: [{ id: "bad" }],
  });

  assert.equal(report.passed, false);
  assert.equal(report.errors[0].code, "INVALID_DOCUMENT_METADATA");
});

test("an explicitly supplied count baseline creates a warning, not a mutation or hard failure", () => {
  const report = summarizeArchiveAudit(
    {
      counts: {
        recordCount: 79,
        documentCount: 0,
        primaryLinkCount: 0,
        missingPrimaryCount: 79,
      },
    },
    { expectedRecordCount: 12010 },
  );

  assert.equal(report.passed, true);
  assert.equal(
    report.warnings.at(-1).code,
    "RECORD_COUNT_DIFFERS_FROM_BASELINE",
  );
});

test("formats a useful human-readable report", () => {
  const report = summarizeArchiveAudit({ counts: { recordCount: 0 } });

  assert.match(formatArchiveAudit(report), /read-only/);
  assert.match(formatArchiveAudit(report), /Result: PASS/);
});
