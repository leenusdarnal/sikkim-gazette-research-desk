export const MAX_EXTRACTED_PDF_PAGES = 200;
export const MAX_EXTRACTED_PDF_CHARACTERS = 1_000_000;

/**
 * Normalize PDF.js text items into a searchable page string.
 * @param {Array<{str?: unknown}>} items
 */
export function normalizePdfTextItems(items) {
  return items
    .map((item) => (typeof item?.str === "string" ? item.str : ""))
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract bounded selectable text from a complete PDF byte buffer.
 * Empty pages are retained so scanned/image-only pages are not retried forever.
 * @param {Uint8Array} bytes
 * @param {{ loadDocument?: (bytes: Uint8Array) => Promise<any> }} [options]
 */
export async function extractSelectablePdfPages(bytes, options = {}) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 5) {
    throw new Error("A complete PDF byte buffer is required for text extraction.");
  }

  const loadDocument =
    options.loadDocument ??
    (async (data) => {
      const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
      return getDocument({
        data,
        useSystemFonts: true,
        isEvalSupported: false,
        disableFontFace: true,
        verbosity: 0,
      }).promise;
    });

  const document = await loadDocument(bytes);
  const pages = [];
  let totalCharacters = 0;
  const pageLimit = Math.min(document.numPages, MAX_EXTRACTED_PDF_PAGES);

  try {
    for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const rawText = normalizePdfTextItems(content.items ?? []);
      const remaining = MAX_EXTRACTED_PDF_CHARACTERS - totalCharacters;
      const extractedText = rawText.slice(0, Math.max(0, remaining));
      totalCharacters += extractedText.length;
      pages.push({
        pageNumber,
        extractedText,
        characterCount: extractedText.length,
      });
      page.cleanup?.();
      if (totalCharacters >= MAX_EXTRACTED_PDF_CHARACTERS) break;
    }
  } finally {
    await document.destroy?.();
  }

  const pagesWithText = pages.filter((page) => page.characterCount > 0).length;
  return {
    pages,
    totalPages: document.numPages,
    pagesProcessed: pages.length,
    pagesWithText,
    pagesWithoutText: pages.length - pagesWithText,
    charactersExtracted: totalCharacters,
    truncated:
      document.numPages > pages.length ||
      totalCharacters >= MAX_EXTRACTED_PDF_CHARACTERS,
  };
}
