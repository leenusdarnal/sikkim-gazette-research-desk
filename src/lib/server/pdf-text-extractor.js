import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export const MAX_GAZETTE_TEXT_PAGES = 200;
export const MAX_GAZETTE_TEXT_CHARACTERS = 1_000_000;
export const GAZETTE_TEXT_PAGES_PER_RUN = 10;
export const GAZETTE_TEXT_CHARACTERS_PER_RUN = 200_000;

/**
 * Extract bounded selectable text from a verified Gazette PDF.
 * The caller is responsible for fetching and validating the official PDF.
 *
 * @param {Uint8Array | ArrayBuffer} input
 * @param {{
 *   startPage?: number;
 *   maxPages?: number;
 *   maxCharacters?: number;
 *   getDocumentImpl?: typeof getDocument;
 * }} options
 */
export async function extractGazettePdfTextPages(
  input,
  {
    startPage = 1,
    maxPages = GAZETTE_TEXT_PAGES_PER_RUN,
    maxCharacters = GAZETTE_TEXT_CHARACTERS_PER_RUN,
    getDocumentImpl = getDocument,
  } = {},
) {
  const bytes =
    input instanceof Uint8Array
      ? input
      : input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : null;

  if (!bytes || bytes.byteLength < 5) {
    throw new Error("A verified Gazette PDF buffer is required.");
  }
  if (!Number.isSafeInteger(startPage) || startPage < 1) {
    throw new Error("The starting PDF page must be a positive integer.");
  }
  if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 20) {
    throw new Error("The extraction page batch must be between 1 and 20.");
  }
  if (
    !Number.isSafeInteger(maxCharacters) ||
    maxCharacters < 1 ||
    maxCharacters > GAZETTE_TEXT_CHARACTERS_PER_RUN
  ) {
    throw new Error("The extraction character budget is invalid.");
  }

  const loadingTask = getDocumentImpl({
    data: bytes,
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  try {
    const pdf = await loadingTask.promise;
    if (!Number.isSafeInteger(pdf.numPages) || pdf.numPages < 1) {
      throw new Error("The Gazette PDF contains no readable pages.");
    }

    const lastPage = Math.min(pdf.numPages, startPage + maxPages - 1);
    const pages = [];
    let totalCharacters = 0;
    let characterLimitReached = false;

    for (let pageNumber = startPage; pageNumber <= lastPage; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      try {
        const content = await page.getTextContent();
        const parts = content.items.map((item) => {
          const textItem = item as { str?: unknown; hasEOL?: boolean };
          return typeof textItem.str === "string"
            ? textItem.str + (textItem.hasEOL ? "\n" : " ")
            : "";
        });
        let extractedText = parts
          .join("")
          .replace(/[ \t]+\n/g, "\n")
          .replace(/ {2,}/g, " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim();

        const remaining = maxCharacters - totalCharacters;
        if (extractedText.length > remaining) {
          extractedText = extractedText.slice(0, remaining);
          characterLimitReached = true;
        }

        pages.push({
          pageNumber,
          extractedText,
          characterCount: extractedText.length,
        });
        totalCharacters += extractedText.length;
      } finally {
        page.cleanup();
      }

      if (characterLimitReached || totalCharacters >= maxCharacters) break;
    }

    return {
      pageCount: pdf.numPages,
      pages,
      totalCharacters,
      nextPage: pages.length ? pages[pages.length - 1].pageNumber + 1 : startPage,
      characterLimitReached,
    };
  } finally {
    await loadingTask.destroy();
  }
}
