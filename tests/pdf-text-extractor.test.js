// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  extractGazettePdfTextPages,
  GAZETTE_TEXT_PAGES_PER_RUN,
  MAX_GAZETTE_TEXT_PAGES,
} from "../src/lib/server/pdf-text-extractor.js";

const pdfBytes = new Uint8Array([37, 80, 68, 70, 45, 49]);

function createPdfStub(pageCount, textByPage = {}) {
  const requestedPages = [];
  let destroyed = false;
  const getDocumentImpl = (options) => {
    assert.equal(options.useSystemFonts, true);
    assert.equal(options.disableFontFace, true);
    return {
      promise: Promise.resolve({
        numPages: pageCount,
        getPage: async (pageNumber) => {
          requestedPages.push(pageNumber);
          return {
            getTextContent: async () => ({
              items: (textByPage[pageNumber] ?? []).map((str, index) => ({
                str,
                hasEOL: index === 0,
              })),
            }),
            cleanup() {},
          };
        },
      }),
      async destroy() {
        destroyed = true;
      },
    };
  };

  return {
    getDocumentImpl,
    requestedPages,
    wasDestroyed: () => destroyed,
  };
}

test(
  "extracts only the requested page window and preserves page numbers",
  async () => {
    const stub = createPdfStub(30, {
      11: ["Sikkim Gazette", "Government Notification"],
      12: ["Department of Home"],
    });

    const result = await extractGazettePdfTextPages(pdfBytes, {
      startPage: 11,
      maxPages: 2,
      getDocumentImpl: stub.getDocumentImpl,
    });

    assert.deepEqual(stub.requestedPages, [11, 12]);
    assert.equal(result.pageCount, 30);
    assert.equal(result.nextPage, 13);
    assert.equal(result.pages.length, 2);
    assert.equal(result.pages[0].pageNumber, 11);
    assert.match(result.pages[0].extractedText, /Sikkim Gazette/);
    assert.equal(
      result.totalCharacters,
      result.pages.reduce((total, page) => total + page.characterCount, 0),
    );
    assert.equal(stub.wasDestroyed(), true);
  },
);

test(
  "stores empty pages so image-only PDFs are not mistaken for unfinished work",
  async () => {
    const stub = createPdfStub(2);
    const result = await extractGazettePdfTextPages(pdfBytes, {
      getDocumentImpl: stub.getDocumentImpl,
    });

    assert.equal(result.pages.length, 2);
    assert.deepEqual(
      result.pages.map((page) => page.extractedText),
      ["", ""],
    );
    assert.equal(result.totalCharacters, 0);
    assert.equal(result.characterLimitReached, false);
  },
);

test("caps extracted text to the remaining character budget", async () => {
  const stub = createPdfStub(2, {
    1: ["This is a long Gazette page."],
    2: ["The next page must not be read."],
  });
  const result = await extractGazettePdfTextPages(pdfBytes, {
    maxPages: 10,
    maxCharacters: 8,
    getDocumentImpl: stub.getDocumentImpl,
  });

  assert.equal(result.totalCharacters, 8);
  assert.equal(result.pages[0].characterCount, 8);
  assert.equal(result.characterLimitReached, true);
  assert.deepEqual(stub.requestedPages, [1]);
});

test("enforces page and invocation limits", async () => {
  assert.equal(GAZETTE_TEXT_PAGES_PER_RUN, 10);
  assert.equal(MAX_GAZETTE_TEXT_PAGES, 200);

  await assert.rejects(
    extractGazettePdfTextPages(pdfBytes, { startPage: 0 }),
    /starting PDF page/,
  );
  await assert.rejects(
    extractGazettePdfTextPages(pdfBytes, { maxPages: 21 }),
    /between 1 and 20/,
  );
  await assert.rejects(
    extractGazettePdfTextPages(pdfBytes, { maxCharacters: 0 }),
    /character budget/,
  );
  await assert.rejects(
    extractGazettePdfTextPages(new Uint8Array([1, 2, 3])),
    /verified Gazette PDF buffer/,
  );
});

test(
  "rejects a PDF with no pages and still closes the loading task",
  async () => {
    const stub = createPdfStub(0);

    await assert.rejects(
      extractGazettePdfTextPages(pdfBytes, {
        getDocumentImpl: stub.getDocumentImpl,
      }),
      /no readable pages/,
    );
    assert.equal(stub.wasDestroyed(), true);
  },
);

function createMinimalPdf(text) {
  const stream = `BT /F1 16 Tf 24 240 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  const parts = ["%PDF-1.4\n"];
  const offsets = [0];

  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.byteLength(parts.join("")));
    parts.push(`${index + 1} 0 obj\n${objects[index]}\nendobj\n`);
  }

  const xrefOffset = Buffer.byteLength(parts.join(""));
  parts.push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) {
    parts.push(`${String(offset).padStart(10, "0")} 00000 n \n`);
  }
  parts.push(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  return new Uint8Array(Buffer.from(parts.join(""), "latin1"));
}

test(
  "extracts selectable text from a real minimal PDF in the Node runtime",
  async () => {
    const result = await extractGazettePdfTextPages(
      createMinimalPdf("Sikkim Gazette extraction fixture"),
      { maxPages: 1 },
    );

    assert.equal(result.pageCount, 1);
    assert.equal(result.pages.length, 1);
    assert.match(
      result.pages[0].extractedText,
      /Sikkim Gazette extraction fixture/,
    );
    assert.equal(result.nextPage, 2);
  },
);
