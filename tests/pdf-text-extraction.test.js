// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  extractSelectablePdfPages,
  normalizePdfTextItems,
} from "../src/lib/pdf-text-extraction.js";

test("normalizes PDF.js text items into searchable text", () => {
  assert.equal(
    normalizePdfTextItems([
      { str: "The" },
      { str: "Water" },
      { str: "" },
      { str: "  Amendment   Act " },
      { str: 42 },
    ]),
    "The Water Amendment Act",
  );
});

test("records empty pages and reports scanned-like pages", async () => {
  const result = await extractSelectablePdfPages(
    new Uint8Array([37, 80, 68, 70, 45]),
    {
      loadDocument: async () => ({
        numPages: 2,
        getPage: async (pageNumber) => ({
          getTextContent: async () => ({
            items:
              pageNumber === 1
                ? [{ str: "Gazette of Sikkim" }]
                : [{ str: "" }],
          }),
          cleanup() {},
        }),
        async destroy() {},
      }),
    },
  );

  assert.equal(result.pagesProcessed, 2);
  assert.equal(result.pagesWithText, 1);
  assert.equal(result.pagesWithoutText, 1);
  assert.equal(result.pages[0].extractedText, "Gazette of Sikkim");
  assert.equal(result.pages[1].extractedText, "");
});

test("caps page processing and total extracted characters", async () => {
  let requestedPages = 0;
  const result = await extractSelectablePdfPages(
    new Uint8Array([37, 80, 68, 70, 45]),
    {
      loadDocument: async () => ({
        numPages: 250,
        getPage: async () => {
          requestedPages += 1;
          return {
            getTextContent: async () => ({ items: [{ str: "x".repeat(6000) }] }),
          };
        },
        async destroy() {},
      }),
    },
  );

  assert.equal(result.pagesProcessed, 167);
  assert.equal(result.charactersExtracted, 1_000_000);
  assert.equal(requestedPages, 167);
  assert.equal(result.truncated, true);
});
