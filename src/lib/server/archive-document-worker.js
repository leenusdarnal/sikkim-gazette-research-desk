import { GazettePdfSourceError } from "./archive-document-errors.js";

const DEFAULT_MAX_DOCUMENTS = 100;
/**
 * @param {{
 * findNextRecord: (excludedRecordIds: string[]) => Promise<{ id: string; sourcePdfUrl: string } | null>;
 * archiveRecord: (record: { id: string; sourcePdfUrl: string }) => Promise<{ documentId: string; sha256: string; byteSize: number; alreadyLinked: boolean }>;
 * deadlineAt: number; maxDocuments?: number; now?: () => number;
 * }} options
 */
export async function runGazettePdfFingerprintBatch({
  findNextRecord,
  archiveRecord,
  deadlineAt,
  maxDocuments = DEFAULT_MAX_DOCUMENTS,
  now = () => Date.now(),
}) {
  if (
    typeof findNextRecord !== "function" ||
    typeof archiveRecord !== "function" ||
    !Number.isFinite(deadlineAt) ||
    !Number.isInteger(maxDocuments) ||
    maxDocuments < 1 ||
    maxDocuments > DEFAULT_MAX_DOCUMENTS ||
    typeof now !== "function"
  ) {
    throw new Error("Gazette PDF fingerprint batch options are invalid.");
  }
  const attemptedIds = new Set();
  const archivedRecords = [];
  const failedRecords = [];
  let queueExhausted = false;
  while (attemptedIds.size < maxDocuments && now() < deadlineAt) {
    const record = await findNextRecord([...attemptedIds]);
    if (!record) {
      queueExhausted = true;
      break;
    }
    if (
      typeof record.id !== "string" ||
      record.id.length === 0 ||
      typeof record.sourcePdfUrl !== "string" ||
      record.sourcePdfUrl.length === 0 ||
      attemptedIds.has(record.id)
    ) {
      throw new Error(
        "Gazette PDF queue returned an invalid or repeated record.",
      );
    }
    attemptedIds.add(record.id);
    try {
      const archived = await archiveRecord(record);
      archivedRecords.push({
        recordId: record.id,
        documentId: archived.documentId,
        sha256: archived.sha256,
        byteSize: archived.byteSize,
        alreadyLinked: archived.alreadyLinked,
      });
    } catch (cause) {
      if (!(cause instanceof GazettePdfSourceError)) {
        throw cause;
      }
      failedRecords.push({
        recordId: record.id,
        code: cause.code,
      });
    }
  }
  const budgetExceeded = now() >= deadlineAt;
  let hasMoreRecords = !queueExhausted;
  if (!queueExhausted && !budgetExceeded) {
    hasMoreRecords = Boolean(await findNextRecord([...attemptedIds]));
  }
  return {
    status:
      failedRecords.length > 0 || hasMoreRecords || budgetExceeded
        ? "partial"
        : "completed",
    recordsProcessed: attemptedIds.size,
    recordsArchived: archivedRecords.length,
    recordsFailed: failedRecords.length,
    hasMoreRecords,
    budgetExceeded,
    records: archivedRecords,
    failures: failedRecords,
  };
}

const SAFE_FAILURE_CODES = new Set([
  "PDF_TIMEOUT",
  "PDF_SOURCE_UNAVAILABLE",
  "PDF_UNAVAILABLE_OR_INVALID",
  "PDF_INVALID",
]);

/**
 * Produce a small, sanitized runtime-log summary. Never include record IDs,
 * source URLs, PDF hashes, response headers or upstream error messages.
 *
 * @param {Awaited<ReturnType<typeof runGazettePdfFingerprintBatch>>} result
 */
export function summarizeGazettePdfFingerprintBatch(result) {
  if (
    !result ||
    !["completed", "partial"].includes(result.status) ||
    !Number.isInteger(result.recordsProcessed) ||
    !Number.isInteger(result.recordsArchived) ||
    !Number.isInteger(result.recordsFailed) ||
    !Array.isArray(result.failures)
  ) {
    throw new Error("Gazette PDF fingerprint batch result is invalid.");
  }

  /** @type {Record<string, number>} */
  const failureCounts = {};
  for (const failure of result.failures) {
    const code = SAFE_FAILURE_CODES.has(failure?.code)
      ? failure.code
      : "UNKNOWN";
    failureCounts[code] = (failureCounts[code] ?? 0) + 1;
  }

  return {
    status: result.status,
    recordsProcessed: result.recordsProcessed,
    recordsArchived: result.recordsArchived,
    recordsFailed: result.recordsFailed,
    hasMoreRecords: Boolean(result.hasMoreRecords),
    budgetExceeded: Boolean(result.budgetExceeded),
    failureCounts,
  };
}
