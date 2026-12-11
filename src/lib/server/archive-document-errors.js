/**
 * Safe, stable classification for failures caused by an official PDF source.
 * Persistence, hashing and unexpected runtime errors must not use this type.
 */
const SOURCE_FAILURE_CODES = new Set([
  "PDF_TIMEOUT",
  "PDF_SOURCE_UNAVAILABLE",
  "PDF_UNAVAILABLE_OR_INVALID",
]);

export class GazettePdfSourceError extends Error {
  /**
   * @param {"PDF_TIMEOUT" | "PDF_SOURCE_UNAVAILABLE" | "PDF_UNAVAILABLE_OR_INVALID"} code
   */
  constructor(code) {
    const safeCode = SOURCE_FAILURE_CODES.has(code)
      ? code
      : "PDF_UNAVAILABLE_OR_INVALID";
    super("The official Gazette PDF could not be retrieved or verified.");
    this.name = "GazettePdfSourceError";
    this.code = safeCode;
  }
}

/**
 * Convert an error raised while fetching/verifying an official PDF into a
 * safe per-record classification. Call only around the source-fetch boundary.
 * @param {unknown} cause
 * @returns {GazettePdfSourceError}
 */
export function toGazettePdfSourceError(cause) {
  if (cause instanceof GazettePdfSourceError) return cause;
  const code =
    cause instanceof Error &&
    (cause.name === "TimeoutError" || cause.name === "AbortError")
      ? "PDF_TIMEOUT"
      : cause instanceof TypeError
        ? "PDF_SOURCE_UNAVAILABLE"
        : "PDF_UNAVAILABLE_OR_INVALID";
  return new GazettePdfSourceError(code);
}
