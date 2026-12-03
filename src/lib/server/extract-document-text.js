import { handlePdfProxyRequest } from "../pdf-api.js";
import { extractSelectablePdfPages } from "../pdf-text-extraction.js";
import { canonicalizeGazettePdfUrl } from "./document-identity.js";
import { persistExtractedGazettePages } from "./db/document-repository.js";
import { readVerifiedGazettePdf } from "./pdf-response.js";

/**
 * Fetch and extract one archived official Gazette PDF.
 * @param {string} documentId
 * @param {string} rawPdfUrl
 * @param {typeof fetch} [fetchImpl]
 */
export async function extractGazetteDocumentText(
  documentId,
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
  const extraction = await extractSelectablePdfPages(verified.bytes);
  await persistExtractedGazettePages(documentId, extraction.pages);

  return {
    ...extraction,
    documentId,
    canonicalPdfUrl,
  };
}
