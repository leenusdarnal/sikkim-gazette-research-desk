import { normalizeArchiveRecord } from "./archive-record.js";

const DEFAULT_MAX_RECORDS = 10;

/**
 * Process one bounded Gazette listing page through an injected persistence
 * function. Records are handled sequentially so one invalid row or failed
 * write does not discard the rest of the page.
 *
 * @param {unknown[]} records
 * @param {{
 *   page: number;
 *   hasNextPage: boolean;
 *   persistRecord: (record: ReturnType<typeof normalizeArchiveRecord>) => Promise<unknown>;
 *   maxRecords?: number;
 * }} options
 * @returns {Promise<{
 *   page: number;
 *   nextPage: number | null;
 *   recordsSeen: number;
 *   recordsPersisted: number;
 *   recordsFailed: number;
 *   results: Array<{
 *     index: number;
 *     identityKey?: string;
 *     operation?: "inserted" | "updated";
 *     status: "persisted" | "failed";
 *     stage?: "validation" | "persistence";
 *     reason?: string;
 *   }>;
 * }>}
 */
export async function ingestGazettePage(records, options) {
  if (!Array.isArray(records)) {
    throw new Error("Gazette ingestion records must be an array.");
  }
  if (
    !options ||
    !Number.isInteger(options.page) ||
    options.page < 1 ||
    typeof options.hasNextPage !== "boolean" ||
    typeof options.persistRecord !== "function"
  ) {
    throw new Error("Gazette ingestion options are invalid.");
  }

  const maxRecords = options.maxRecords ?? DEFAULT_MAX_RECORDS;
  if (
    !Number.isInteger(maxRecords) ||
    maxRecords < 1 ||
    maxRecords > DEFAULT_MAX_RECORDS
  ) {
    throw new Error("Gazette ingestion page limit must be between 1 and 10.");
  }
  if (records.length > maxRecords) {
    throw new Error("Gazette ingestion page exceeds its record limit.");
  }

  /** @type {Array<{
   *   index: number;
   *   identityKey?: string;
   *   operation?: "inserted" | "updated";
   *   status: "persisted" | "failed";
   *   stage?: "validation" | "persistence";
   *   reason?: string;
   * }>} */
  const results = [];
  let recordsPersisted = 0;
  let recordsFailed = 0;

  for (const [index, input] of records.entries()) {
    let normalized;
    try {
      normalized = normalizeArchiveRecord(input);
    } catch (cause) {
      recordsFailed += 1;
      results.push({
        index,
        status: "failed",
        stage: "validation",
        reason:
          cause instanceof Error
            ? cause.message
            : "Gazette record failed validation.",
      });
      continue;
    }

    try {
      const persisted = await options.persistRecord(normalized);
      recordsPersisted += 1;
      const operation =
        persisted && typeof persisted === "object" && "inserted" in persisted
          ? persisted.inserted === true
            ? "inserted"
            : "updated"
          : undefined;
      results.push({
        index,
        identityKey: normalized.identityKey,
        ...(operation ? { operation } : {}),
        status: "persisted",
      });
    } catch {
      recordsFailed += 1;
      results.push({
        index,
        identityKey: normalized.identityKey,
        status: "failed",
        stage: "persistence",
        reason: "Gazette record could not be saved.",
      });
    }
  }

  return {
    page: options.page,
    nextPage: options.hasNextPage ? options.page + 1 : null,
    recordsSeen: records.length,
    recordsPersisted,
    recordsFailed,
    results,
  };
}
