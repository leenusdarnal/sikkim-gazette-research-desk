// @ts-nocheck
export function summarizeArchiveAudit(data, options = {}) {
  const counts = data.counts ?? {};
  const recordCount = Number(counts.recordCount ?? 0);
  const documentCount = Number(counts.documentCount ?? 0);
  const primaryLinkCount = Number(counts.primaryLinkCount ?? 0);
  const missingPrimaryCount = Number(counts.missingPrimaryCount ?? 0);
  const orphanDocumentCount = Number(
    counts.orphanDocumentCount ?? data.orphanDocuments?.length ?? 0,
  );
  const duplicateUrls = data.duplicateUrls ?? [];
  const duplicateHashes = data.duplicateHashes ?? [];
  const invalidDocuments = data.invalidDocuments ?? [];
  const latestRun = data.latestRun ?? null;
  const warnings = [];
  const errors = [];

  if (missingPrimaryCount > 0) {
    warnings.push({
      code: "MISSING_PRIMARY_PDF",
      count: missingPrimaryCount,
      message:
        "Gazette records do not yet have a primary PDF fingerprint relationship.",
    });
  }
  if (orphanDocumentCount > 0) {
    warnings.push({
      code: "ORPHAN_DOCUMENT",
      count: orphanDocumentCount,
      message: "Fingerprint documents are not linked to any Gazette record.",
    });
  }
  if (duplicateUrls.length > 0) {
    warnings.push({
      code: "DUPLICATE_CANONICAL_URL",
      count: duplicateUrls.length,
      message:
        "Canonical PDF URLs occur in more than one source-document row.",
    });
  }
  if (duplicateHashes.length > 0) {
    warnings.push({
      code: "DUPLICATE_SHA256",
      count: duplicateHashes.length,
      message: "SHA-256 values occur in more than one source-document row.",
    });
  }
  if (invalidDocuments.length > 0) {
    errors.push({
      code: "INVALID_DOCUMENT_METADATA",
      count: invalidDocuments.length,
      message:
        "A source document has an invalid hash, non-official URL, or missing/invalid byte size.",
    });
  }
  if (latestRun && ["queued", "running"].includes(latestRun.status)) {
    warnings.push({
      code: "ACTIVE_INGESTION_RUN",
      status: latestRun.status,
      cursorPage: Number(latestRun.cursorPage),
      createdAt: latestRun.createdAt,
      message:
        "An ingestion run is still marked active; assess its age and worker/lease semantics before intervention.",
    });
  }
  if (
    options.expectedRecordCount !== undefined &&
    recordCount !== options.expectedRecordCount
  ) {
    warnings.push({
      code: "RECORD_COUNT_DIFFERS_FROM_BASELINE",
      expected: options.expectedRecordCount,
      actual: recordCount,
      message:
        "The live record count differs from the explicitly supplied comparison baseline.",
    });
  }

  return {
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    mode: "read-only",
    counts: {
      records: recordCount,
      sourceDocuments: documentCount,
      primaryPdfLinks: primaryLinkCount,
      recordsMissingPrimaryPdf: missingPrimaryCount,
      orphanDocuments: orphanDocumentCount,
    },
    integrity: {
      duplicateCanonicalUrls: duplicateUrls.length,
      duplicateSha256: duplicateHashes.length,
      invalidDocuments: invalidDocuments.length,
    },
    latestIngestionRun: latestRun,
    warnings,
    errors,
    passed: errors.length === 0,
  };
}

export function formatArchiveAudit(report) {
  const lines = [
    "Gazette Desk archive integrity audit (read-only)",
    `Generated: ${report.generatedAt}`,
    `Records: ${report.counts.records} | Documents: ${report.counts.sourceDocuments} | Primary PDF links: ${report.counts.primaryPdfLinks}`,
    `Missing primary PDF links: ${report.counts.recordsMissingPrimaryPdf} | Orphan documents: ${report.counts.orphanDocuments}`,
    `Duplicate URLs: ${report.integrity.duplicateCanonicalUrls} | Duplicate SHA-256: ${report.integrity.duplicateSha256} | Invalid documents: ${report.integrity.invalidDocuments}`,
  ];

  if (report.latestIngestionRun) {
    const run = report.latestIngestionRun;
    lines.push(
      `Latest ingestion: ${run.status} | cursor page ${run.cursorPage} | seen ${run.recordsSeen} | inserted ${run.recordsInserted} | updated ${run.recordsUpdated} | failed ${run.recordsFailed}`,
    );
  } else {
    lines.push("Latest ingestion: no run ledger entry");
  }

  for (const item of report.warnings) {
    lines.push(`WARNING [${item.code}]: ${item.message}`);
  }
  for (const item of report.errors) {
    lines.push(`ERROR [${item.code}]: ${item.message}`);
  }

  lines.push(
    report.passed
      ? "Result: PASS (no integrity errors)"
      : "Result: FAIL (integrity errors found)",
  );
  return lines.join("\n");
}
