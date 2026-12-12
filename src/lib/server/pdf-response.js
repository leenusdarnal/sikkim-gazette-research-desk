import { readCappedPdfBody } from "../pdf-proxy.js";
import { MAX_PDF_BYTES } from "../pdf-limits.js";
import { GazettePdfSourceError } from "./archive-document-errors.js";

/**
 * Read and verify a complete PDF response under the shared preview size cap.
 *
 * @param {Response} response
 * @returns {Promise<{ bytes: Uint8Array; etag: string | null; lastModified: string | null }>}
 */
export async function readVerifiedGazettePdf(response) {
  /** @param {"PDF_TIMEOUT" | "PDF_SOURCE_UNAVAILABLE" | "PDF_UNAVAILABLE_OR_INVALID" | "PDF_INVALID"} code */
  const reject = async (code) => {
    try {
      await response.body?.cancel();
    } catch {
      // Preserve the validation failure.
    }
    throw new GazettePdfSourceError(code);
  };

  if (response.status !== 200) {
    if (response.status === 502) {
      const failureCode = response.headers.get("x-gazette-pdf-failure-code");
      if (
        failureCode === "PDF_TIMEOUT" ||
        failureCode === "PDF_SOURCE_UNAVAILABLE" ||
        failureCode === "PDF_UNAVAILABLE_OR_INVALID" ||
        failureCode === "PDF_INVALID"
      ) {
        return reject(failureCode);
      }
      return reject("PDF_SOURCE_UNAVAILABLE");
    }
    return reject("PDF_INVALID");
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!/^application\/pdf(?:\s*;|$)/i.test(contentType)) {
    return reject("PDF_INVALID");
  }

  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (
      !Number.isSafeInteger(contentLength) ||
      contentLength < 1 ||
      contentLength > MAX_PDF_BYTES
    ) {
      return reject("PDF_INVALID");
    }
  }

  const bytes = await readCappedPdfBody(response.body, MAX_PDF_BYTES);
  if (!bytes || bytes.byteLength < 5) {
    throw new GazettePdfSourceError("PDF_INVALID");
  }

  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-")) {
    throw new GazettePdfSourceError("PDF_INVALID");
  }

  return {
    bytes,
    etag: response.headers.get("etag"),
    lastModified: response.headers.get("last-modified"),
  };
}
