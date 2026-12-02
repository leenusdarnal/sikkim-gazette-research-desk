import { safePdfUrl } from "../gazette-parser.js";
import { MAX_PDF_BYTES } from "../pdf-limits.js";

export const MAX_ARCHIVE_PDF_BYTES = MAX_PDF_BYTES;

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
 * Hash a bounded PDF byte buffer using Web Crypto. The caller must fetch only
 * a canonical URL and verify the PDF response before passing bytes here.
 *
 * @param {ArrayBuffer | Uint8Array} input
 * @returns {Promise<string>}
 */
export async function hashGazettePdf(input) {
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

  const digestInput = new Uint8Array(bytes.byteLength);
  digestInput.set(bytes);
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    digestInput.buffer,
  );
  return [...new Uint8Array(digest)]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Build the content identity used to deduplicate source documents.
 *
 * @param {unknown} url
 * @param {ArrayBuffer | Uint8Array} bytes
 * @returns {Promise<{ canonicalPdfUrl: string; sha256: string; byteSize: number }>}
 */
export async function createGazetteDocumentIdentity(url, bytes) {
  const canonicalPdfUrl = canonicalizeGazettePdfUrl(url);
  const sha256 = await hashGazettePdf(bytes);
  const byteSize = bytes.byteLength;

  return { canonicalPdfUrl, sha256, byteSize };
}
