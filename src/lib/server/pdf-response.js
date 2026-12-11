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
  /** @param {"PDF_SOURCE_UNAVAILABLE" | "PDF_INVALID"} code @param {string} message */
  const reject = async (code, message) => {
    try {
      await response.body?.cancel();
    } catch {
      // Preserve the validation failure.
    }
    throw new GazettePdfSourceError(code, message);
  };

  if (response.status !== 200) {
    return reject(
      response.status === 502 ? "PDF_SOURCE_UNAVAILABLE" : "PDF_INVALID",
      "The official Gazette PDF response was not complete.",
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!/^application\/pdf(?:\s*;|$)/i.test(contentType)) {
    return reject(
      "PDF_INVALID",
      "The official source did not return a PDF file.",
    );
  }

  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (
      !Number.isSafeInteger(contentLength) ||
      contentLength < 1 ||
      contentLength > MAX_PDF_BYTES
    ) {
      return reject(
        "PDF_INVALID",
        "The official Gazette PDF size is invalid or too large.",
      );
    }
  }

  const bytes = await readCappedPdfBody(response.body, MAX_PDF_BYTES);
  if (!bytes || bytes.byteLength < 5) {
    throw new GazettePdfSourceError(
      "PDF_INVALID",
      "The official Gazette PDF response is empty or too large.",
    );
  }

  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-")) {
    throw new GazettePdfSourceError(
      "PDF_INVALID",
      "The official source did not return a valid PDF signature.",
    );
  }

  return {
    bytes,
    etag: response.headers.get("etag"),
    lastModified: response.headers.get("last-modified"),
  };
}
