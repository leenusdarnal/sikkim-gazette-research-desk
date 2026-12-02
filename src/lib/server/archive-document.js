import { handlePdfProxyRequest } from "../pdf-api.js";
import {
  canonicalizeGazettePdfUrl,
  createGazetteDocumentIdentity,
} from "./document-identity.js";
import { linkGazetteDocument } from "./db/document-repository.js";
import { readVerifiedGazettePdf } from "./pdf-response.js";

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
