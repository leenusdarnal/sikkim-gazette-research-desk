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
      message: "Records are missing primary PDF fingerprint links.",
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
  if (latestRun && ["queued", "running"].includes(latestRun.status)) {
    warnings.push({
      code: "ACTIVE_INGESTION_RUN",
      status: latestRun.status,
      cursorPage: Number(latestRun.cursorPage),
      createdAt: latestRun.createdAt,
      message:
        "Review the active run; status alone does not prove a stuck lease.",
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
      message: "Live count differs from the supplied comparison baseline.",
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
  ];
  lines.push(
    [
      "Records:",
      report.counts.records,
      "| Documents:",
      report.counts.sourceDocuments,
      "| Primary PDF links:",
      report.counts.primaryPdfLinks,
    ].join(" "),
  );
  lines.push(
    [
      "Missing primary links:",
      report.counts.recordsMissingPrimaryPdf,
      "| Orphan documents:",
      report.counts.orphanDocuments,
    ].join(" "),
  );
  lines.push(
    [
      "Duplicate URLs:",
      report.integrity.duplicateCanonicalUrls,
      "| Duplicate SHA-256:",
      report.integrity.duplicateSha256,
      "| Invalid:",
      report.integrity.invalidDocuments,
    ].join(" "),
  );

  if (report.latestIngestionRun) {
    const run = report.latestIngestionRun;
    lines.push(
      [
        "Latest ingestion:",
        run.status,
        "| cursor:",
        run.cursorPage,
        "| seen:",
        run.recordsSeen,
        "| inserted:",
        run.recordsInserted,
        "| updated:",
        run.recordsUpdated,
        "| failed:",
        run.recordsFailed,
      ].join(" "),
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
