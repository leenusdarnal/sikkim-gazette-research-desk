import { handlePdfProxyRequest } from "../pdf-api.js";
import { readCappedPdfBody } from "../pdf-proxy.js";
import { MAX_PDF_BYTES } from "../pdf-limits.js";
import {
  canonicalizeGazettePdfUrl,
  createGazetteDocumentIdentity,
} from "./document-identity.js";
import { linkGazetteDocument } from "./db/document-repository.js";

/**
 * Read and verify a complete PDF response under the shared preview size cap.
 *
 * @param {Response} response
 * @returns {Promise<{ bytes: Uint8Array; etag: string | null; lastModified: string | null }>}
 */
export async function readVerifiedGazettePdf(response) {
  /** @param {string} message */
  const reject = async (message) => {
    try {
      await response.body?.cancel();
    } catch {
      // Preserve the validation failure.
    }
    throw new Error(message);
  };

  if (response.status !== 200) {
    return reject("The official Gazette PDF response was not complete.");
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!/^application\/pdf(?:\s*;|$)/i.test(contentType)) {
    return reject("The official source did not return a PDF file.");
  }

  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (
      !Number.isSafeInteger(contentLength) ||
      contentLength < 1 ||
      contentLength > MAX_PDF_BYTES
    ) {
      return reject("The official Gazette PDF size is invalid or too large.");
    }
  }

  const bytes = await readCappedPdfBody(response.body, MAX_PDF_BYTES);
  if (!bytes || bytes.byteLength < 5) {
    throw new Error("The official Gazette PDF response is empty or too large.");
  }

  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-")) {
    throw new Error(
      "The official source did not return a valid PDF signature.",
    );
  }

  return {
    bytes,
    etag: response.headers.get("etag"),
    lastModified: response.headers.get("last-modified"),
  };
}

/**
 * Fetch a complete official PDF through the same allowlist, redirect, content
 * type and byte-cap rules as the reader proxy, then hash and link it.
 *
 * This is a server-only operation and is not exposed through a public route.
 *
 * @param {string} recordId
 * @param {string} rawPdfUrl
 * @param {typeof fetch} [fetchImpl]
 */
export async function archiveGazettePdf(
  recordId,
  rawPdfUrl,
  fetchImpl = fetch,
) {
  const canonicalPdfUrl = canonicalizeGazettePdfUrl(rawPdfUrl);
  const proxyUrl = new URL("https://gazette-desk.internal/api/pdf");
  proxyUrl.searchParams.set("url", canonicalPdfUrl);

  const response = await handlePdfProxyRequest({
    url: proxyUrl,
    request: new Request(proxyUrl),
    fetchImpl,
  });
  const verified = await readVerifiedGazettePdf(response);
  const identity = await createGazetteDocumentIdentity(
    canonicalPdfUrl,
    verified.bytes,
  );
  const linked = await linkGazetteDocument(recordId, identity, {
    etag: verified.etag,
    lastModified: verified.lastModified,
  });

  return {
    ...identity,
    documentId: linked.documentId,
    alreadyLinked: linked.alreadyLinked,
  };
}
