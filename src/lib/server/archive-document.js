import { handlePdfProxyRequest } from "../pdf-api.js";
import { GazettePdfSourceError } from "./archive-document-errors.js";
import {
  canonicalizeGazettePdfUrl,
  createGazetteDocumentIdentity,
} from "./document-identity.js";
import { linkGazetteDocument } from "./db/document-repository.js";
import { readVerifiedGazettePdf } from "./pdf-response.js";

/**
 * Fetch and validate a complete official PDF through the shared allowlist,
 * redirect, content-type and byte-cap rules used by the reader proxy.
 *
 * @param {string} rawPdfUrl
 * @param {typeof fetch} [fetchImpl]
 */
export async function fetchVerifiedGazettePdf(rawPdfUrl, fetchImpl = fetch) {
  try {
    const canonicalPdfUrl = canonicalizeGazettePdfUrl(rawPdfUrl);
    const proxyUrl = new URL("https://gazette-desk.internal/api/pdf");
    proxyUrl.searchParams.set("url", canonicalPdfUrl);

    const response = await handlePdfProxyRequest({
      url: proxyUrl,
      request: new Request(proxyUrl),
      fetchImpl,
    });
    const verified = await readVerifiedGazettePdf(response);

    return { canonicalPdfUrl, ...verified };
  } catch (cause) {
    const code =
      cause instanceof Error &&
      (cause.name === "TimeoutError" || cause.name === "AbortError")
        ? "PDF_TIMEOUT"
        : cause instanceof TypeError
          ? "PDF_SOURCE_UNAVAILABLE"
          : "PDF_UNAVAILABLE_OR_INVALID";
    throw new GazettePdfSourceError(code);
  }
}

/**
 * Archive a verified official PDF by SHA-256 and link it to its Gazette row.
 * The caller must persist only the identity; PDF bytes are intentionally not
 * copied into PostgreSQL.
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
  const verified = await fetchVerifiedGazettePdf(rawPdfUrl, fetchImpl);
  const identity = await createGazetteDocumentIdentity(
    verified.canonicalPdfUrl,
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
