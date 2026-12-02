// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { joinPdfTextItems } from "../src/lib/pdf-text-limits.js";

test("joins PDF text items and normalizes whitespace", () => {
  assert.equal(
    joinPdfTextItems([
      { str: "  Sikkim " },
      { str: " Government" },
      { str: " Gazette  " },
      { str: 42 },
      {},
    ]),
    "Sikkim Government Gazette",
  );
});

test("caps joined text at the requested character budget", () => {
  assert.equal(
    joinPdfTextItems([{ str: "12345" }, { str: "67890" }], 7),
    "12345 6",
  );
  assert.equal(joinPdfTextItems([{ str: "large" }], 0), "");
  assert.equal(joinPdfTextItems([{ str: "large" }], 2.9), "la");
});

test("handles empty items and invalid limits safely", () => {
  assert.equal(joinPdfTextItems([]), "");
  assert.equal(joinPdfTextItems([{ str: "Gazette" }], Infinity), "Gazette");
});
