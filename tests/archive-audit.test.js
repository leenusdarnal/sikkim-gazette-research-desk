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
        officialPdfUrlCount: 12,
        documentCount: 12,
        primaryLinkCount: 12,
        recordsWithPrimaryCount: 12,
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
  assert.equal(report.counts.primaryPdfCoveragePercent, 100);
  assert.equal(report.warnings.length, 0);
});

test(
  "reports missing links, duplicates, orphan docs and queued state",
  () => {
    const report = summarizeArchiveAudit(
      {
        counts: {
          recordCount: 80,
          officialPdfUrlCount: 80,
          documentCount: 1,
          primaryLinkCount: 1,
          recordsWithPrimaryCount: 1,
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
          lastAttemptAt: "2026-12-09T02:52:12.846Z",
          createdAt: "2026-12-03T12:48:02.825Z",
        },
      },
      { generatedAt: "2026-12-09T12:00:00.000Z" },
    );

    assert.equal(report.passed, true);
    assert.equal(report.counts.primaryPdfCoveragePercent, 1.25);
    assert.deepEqual(
      report.warnings.map((warning) => warning.code),
      [
        "MISSING_PRIMARY_PDF",
        "ORPHAN_DOCUMENT",
        "DUPLICATE_CANONICAL_URL",
        "DUPLICATE_SHA256",
        "QUEUED_INGESTION_CONTINUATION",
      ],
    );
    assert.equal(report.latestIngestionRun.state, "queued-continuation");
  },
);

test(
  "detects an overdue queued continuation and incomplete PDF URL coverage",
  () => {
    const report = summarizeArchiveAudit(
      {
        counts: {
          recordCount: 10,
          officialPdfUrlCount: 8,
          documentCount: 0,
          missingPrimaryCount: 10,
        },
        latestRun: {
          status: "queued",
          lastAttemptAt: "2026-12-07T00:00:00.000Z",
          cursorPage: 5,
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      },
      { generatedAt: "2026-12-09T12:00:00.000Z" },
    );

    assert.equal(report.latestIngestionRun.state, "overdue-queued");
    assert.ok(
      report.warnings.some(
        (warning) => warning.code === "INGESTION_RUN_OVERDUE",
      ),
    );
    assert.ok(
      report.warnings.some(
        (warning) => warning.code === "MISSING_OFFICIAL_PDF_URL",
      ),
    );
  },
);

test("stale running leases are distinguished from recent active leases", () => {
  const report = summarizeArchiveAudit(
    {
      counts: { recordCount: 0 },
      latestRun: {
        status: "running",
        startedAt: "2026-12-09T11:40:00.000Z",
        cursorPage: 2,
      },
    },
    { generatedAt: "2026-12-09T12:00:00.000Z" },
  );

  assert.equal(report.latestIngestionRun.state, "stale-running");
  assert.equal(report.warnings[0].code, "STALE_RUNNING_INGESTION_RUN");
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

test(
  "warns when the observed count differs from a supplied baseline",
  () => {
    const report = summarizeArchiveAudit(
      {
        counts: {
          recordCount: 79,
          documentCount: 0,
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
  },
);

test("formats coverage and run-state details", () => {
  const report = summarizeArchiveAudit(
    {
      counts: {
        recordCount: 80,
        officialPdfUrlCount: 80,
        documentCount: 1,
        recordsWithPrimaryCount: 1,
        missingPrimaryCount: 79,
      },
      latestRun: {
        status: "queued",
        cursorPage: 9,
        lastAttemptAt: "2026-12-09T02:52:12.846Z",
      },
    },
    { generatedAt: "2026-12-09T12:00:00.000Z" },
  );
  const text = formatArchiveAudit(report);

  assert.match(text, /Primary PDF coverage: 1\/80 \(1.25%\)/);
  assert.match(text, /queued-continuation/);
  assert.match(text, /last attempt:/);
});
