const DEFAULT_MAX_DOCUMENTS = 100;
/** @param {unknown} cause */
function getFailureCode(cause) {
  const name = cause instanceof Error ? cause.name : "";
  if (name === "TimeoutError" || name === "AbortError") return "PDF_TIMEOUT";
  if (name === "TypeError") return "PDF_SOURCE_UNAVAILABLE";
  return "PDF_UNAVAILABLE_OR_INVALID";
}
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
      failedRecords.push({
        recordId: record.id,
        code: getFailureCode(cause),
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
