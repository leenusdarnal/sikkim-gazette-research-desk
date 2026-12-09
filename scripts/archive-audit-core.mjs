// @ts-nocheck
import { classifyIngestionRun } from "../src/lib/ingestion-run-state.js";

export function summarizeArchiveAudit(data, options = {}) {
  const counts = data.counts ?? {};
  const recordCount = Number(counts.recordCount ?? 0);
  const documentCount = Number(counts.documentCount ?? 0);
  const primaryLinkCount = Number(counts.primaryLinkCount ?? 0);
  const missingPrimaryCount = Number(counts.missingPrimaryCount ?? 0);
  const officialPdfUrlCount = Number(counts.officialPdfUrlCount ?? recordCount);
  const recordsWithPrimaryCount = Number(
    counts.recordsWithPrimaryCount ??
      Math.max(0, recordCount - missingPrimaryCount),
  );
  const orphanDocumentCount = Number(
    counts.orphanDocumentCount ?? data.orphanDocuments?.length ?? 0,
  );
  const duplicateUrls = data.duplicateUrls ?? [];
  const duplicateHashes = data.duplicateHashes ?? [];
  const invalidDocuments = data.invalidDocuments ?? [];
  const latestRun = data.latestRun ?? null;
  const warnings = [];
  const errors = [];
  const generatedAt = options.generatedAt ?? new Date().toISOString();

  if (missingPrimaryCount > 0) {
    warnings.push({
      code: "MISSING_PRIMARY_PDF",
      count: missingPrimaryCount,
      message: "Records are missing primary PDF fingerprint links.",
    });
  }
  if (officialPdfUrlCount < recordCount) {
    warnings.push({
      code: "MISSING_OFFICIAL_PDF_URL",
      count: recordCount - officialPdfUrlCount,
      message: "Gazette records are missing an official PDF URL.",
    });
  }
  if (orphanDocumentCount > 0) {
    warnings.push({
      code: "ORPHAN_DOCUMENT",
      count: orphanDocumentCount,
      message: "Source documents are not linked to Gazette records.",
    });
  }
  if (duplicateUrls.length > 0) {
    warnings.push({
      code: "DUPLICATE_CANONICAL_URL",
      count: duplicateUrls.length,
      message: "Canonical PDF URLs appear in multiple document rows.",
    });
  }
  if (duplicateHashes.length > 0) {
    warnings.push({
      code: "DUPLICATE_SHA256",
      count: duplicateHashes.length,
      message: "SHA-256 values appear in multiple document rows.",
    });
  }
  if (invalidDocuments.length > 0) {
    errors.push({
      code: "INVALID_DOCUMENT_METADATA",
      count: invalidDocuments.length,
      message: "A document has an invalid hash, URL or file size.",
    });
  }

  let classifiedRun = latestRun;
  if (latestRun) {
    const classification = classifyIngestionRun(
      latestRun,
      new Date(generatedAt),
    );
    classifiedRun = {
      ...latestRun,
      state: classification.state,
      stateAgeMs: classification.ageMs,
    };

    if (classification.state === "queued-continuation") {
      warnings.push({
        code: "QUEUED_INGESTION_CONTINUATION",
        status: latestRun.status,
        cursorPage: Number(latestRun.cursorPage),
        ageMs: classification.ageMs,
        message:
          "The run is queued at its saved cursor awaiting the next scheduled invocation; this is not an active worker lease.",
      });
    }
    if (classification.state === "overdue-queued") {
      warnings.push({
        code: "INGESTION_RUN_OVERDUE",
        status: latestRun.status,
        cursorPage: Number(latestRun.cursorPage),
        ageMs: classification.ageMs,
        message:
          "The queued ingestion continuation has not been attempted within the 26-hour continuation window.",
      });
    }
    if (classification.state === "active-running") {
      warnings.push({
        code: "ACTIVE_INGESTION_RUN",
        status: latestRun.status,
        cursorPage: Number(latestRun.cursorPage),
        ageMs: classification.ageMs,
        message:
          "An ingestion worker currently holds a recent execution lease.",
      });
    }
    if (classification.state === "stale-running") {
      warnings.push({
        code: "STALE_RUNNING_INGESTION_RUN",
        status: latestRun.status,
        cursorPage: Number(latestRun.cursorPage),
        ageMs: classification.ageMs,
        message:
          "The running ingestion lease is at least ten minutes old or has no valid start timestamp.",
      });
    }
  }

  if (
    options.expectedRecordCount !== undefined &&
    recordCount !== options.expectedRecordCount
  ) {
    warnings.push({
      code: "RECORD_COUNT_DIFFERS_FROM_BASELINE",
      expected: options.expectedRecordCount,
      actual: recordCount,
      message: "Live count differs from the supplied comparison baseline.",
    });
  }

  const primaryCoveragePercent =
    recordCount === 0
      ? 100
      : Math.round((recordsWithPrimaryCount / recordCount) * 10000) / 100;

  return {
    generatedAt,
    mode: "read-only",
    counts: {
      records: recordCount,
      officialPdfUrls: officialPdfUrlCount,
      sourceDocuments: documentCount,
      primaryPdfLinks: primaryLinkCount,
      recordsWithPrimaryPdf: recordsWithPrimaryCount,
      recordsMissingPrimaryPdf: missingPrimaryCount,
      primaryPdfCoveragePercent: primaryCoveragePercent,
      orphanDocuments: orphanDocumentCount,
    },
    integrity: {
      duplicateCanonicalUrls: duplicateUrls.length,
      duplicateSha256: duplicateHashes.length,
      invalidDocuments: invalidDocuments.length,
    },
    latestIngestionRun: classifiedRun,
    warnings,
    errors,
    passed: errors.length === 0,
  };
}

export function formatArchiveAudit(report) {
  const lines = [
    "Gazette Desk archive integrity audit (read-only)",
    "Generated: " + report.generatedAt,
    "Records: " +
      report.counts.records +
      " | Official PDF URLs: " +
      report.counts.officialPdfUrls +
      " | Source documents: " +
      report.counts.sourceDocuments,
    "Primary PDF coverage: " +
      report.counts.recordsWithPrimaryPdf +
      "/" +
      report.counts.records +
      " (" +
      report.counts.primaryPdfCoveragePercent +
      "%) | Links: " +
      report.counts.primaryPdfLinks +
      " | Missing: " +
      report.counts.recordsMissingPrimaryPdf,
    "Orphan documents: " + report.counts.orphanDocuments,
    "Duplicate URLs: " +
      report.integrity.duplicateCanonicalUrls +
      " | Duplicate SHA-256: " +
      report.integrity.duplicateSha256 +
      " | Invalid metadata: " +
      report.integrity.invalidDocuments,
  ];

  if (report.latestIngestionRun) {
    const run = report.latestIngestionRun;
    lines.push(
      "Latest ingestion: " +
        run.status +
        " (" +
        run.state +
        ") | cursor: " +
        run.cursorPage +
        " | seen: " +
        run.recordsSeen +
        " | inserted: " +
        run.recordsInserted +
        " | updated: " +
        run.recordsUpdated +
        " | failed: " +
        run.recordsFailed +
        " | last attempt: " +
        (run.lastAttemptAt ?? "unknown") +
        " | lease: " +
        (run.startedAt ?? "none"),
    );
  } else {
    lines.push("Latest ingestion: no run ledger entry");
  }

  for (const item of report.warnings) {
    lines.push("WARNING [" + item.code + "]: " + item.message);
  }
  for (const item of report.errors) {
    lines.push("ERROR [" + item.code + "]: " + item.message);
  }

  lines.push(
    report.passed
      ? "Result: PASS (no integrity errors)"
      : "Result: FAIL (integrity errors found)",
  );
  return lines.join("\n");
}
