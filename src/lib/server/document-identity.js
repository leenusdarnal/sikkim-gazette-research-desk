import { createHash } from "node:crypto";
import { safePdfUrl } from "./gazette-parser.js";

export const MAX_ARCHIVE_PDF_BYTES = 25 * 1024 * 1024;

/**
 * Return the canonical official PDF URL used for document-level comparison.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function canonicalizeGazettePdfUrl(value) {
  if (typeof value !== "string") {
    throw new Error("Gazette PDF URL must be text.");
  }

  const canonicalUrl = safePdfUrl(value);
  if (!canonicalUrl) {
    throw new Error("Gazette PDF URL is not on the official allowlist.");
  }

  return canonicalUrl;
}

/**
 * Hash a bounded PDF byte buffer. The caller must fetch only a canonical URL
 * and verify the PDF response before passing bytes to this function.
 *
 * @param {ArrayBuffer | Uint8Array} input
 * @returns {string}
 */
export function hashGazettePdf(input) {
  const bytes =
    input instanceof Uint8Array
      ? input
      : input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : null;

  if (!bytes || bytes.byteLength === 0) {
    throw new Error("Gazette PDF bytes are missing.");
  }
  if (bytes.byteLength > MAX_ARCHIVE_PDF_BYTES) {
    throw new Error("Gazette PDF exceeds the archive hashing limit.");
  }

  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * Build the content identity used to deduplicate source documents.
 *
 * @param {unknown} url
 * @param {ArrayBuffer | Uint8Array} bytes
 * @returns {{ canonicalPdfUrl: string; sha256: string; byteSize: number }}
 */
export function createGazetteDocumentIdentity(url, bytes) {
  const canonicalPdfUrl = canonicalizeGazettePdfUrl(url);
  const sha256 = hashGazettePdf(bytes);
  const byteSize =
    bytes instanceof Uint8Array ? bytes.byteLength : bytes.byteLength;

  return { canonicalPdfUrl, sha256, byteSize };
}
