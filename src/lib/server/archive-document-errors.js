/**
 * @typedef {"PDF_SOURCE_UNAVAILABLE" | "PDF_INVALID"} GazettePdfSourceErrorCode
 */

export class GazettePdfSourceError extends Error {
  /**
   * @param {GazettePdfSourceErrorCode} code
   * @param {string} message
   */
  constructor(code, message) {
    super(message);
    this.name = "GazettePdfSourceError";
    this.code = code;
  }
}
