/**
 * @typedef {
 *   | "PDF_TIMEOUT"
 *   | "PDF_SOURCE_UNAVAILABLE"
 *   | "PDF_UNAVAILABLE_OR_INVALID"
 *   | "PDF_INVALID"
 * } GazettePdfSourceErrorCode
 */

const SOURCE_FAILURE_CODES = new Set([
  "PDF_TIMEOUT",
  "PDF_SOURCE_UNAVAILABLE",
  "PDF_UNAVAILABLE_OR_INVALID",
  "PDF_INVALID",
]);

export class GazettePdfSourceError extends Error {
  /**
   * @param {GazettePdfSourceErrorCode} code
   * @param {string} [message]
   */
  constructor(
    code,
    message = "The official Gazette PDF could not be retrieved or verified.",
  ) {
    const safeCode = SOURCE_FAILURE_CODES.has(code)
      ? code
      : "PDF_UNAVAILABLE_OR_INVALID";
    super(message);
    this.name = "GazettePdfSourceError";
    this.code = safeCode;
  }
}

/**
 * Convert an exception raised only at the upstream fetch/body-read boundary
 * into a safe per-record source failure. Do not call for arbitrary workflow
 * errors, hashing failures, or persistence failures.
 * @param {unknown} cause
 * @returns {GazettePdfSourceError}
 */
export function toGazettePdfSourceError(cause) {
  const code =
    cause instanceof Error &&
    (cause.name === "TimeoutError" || cause.name === "AbortError")
      ? "PDF_TIMEOUT"
      : cause instanceof TypeError
        ? "PDF_SOURCE_UNAVAILABLE"
        : "PDF_UNAVAILABLE_OR_INVALID";
  return new GazettePdfSourceError(code);
}
