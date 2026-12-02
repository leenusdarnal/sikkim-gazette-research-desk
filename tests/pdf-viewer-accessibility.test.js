// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { getPdfPageAnnouncement } from "../src/lib/pdf-viewer-accessibility.js";

test("announces the current page and total page count", () => {
  assert.equal(getPdfPageAnnouncement(1, 12), "Page 1 of 12 displayed.");
  assert.equal(getPdfPageAnnouncement(12, 12), "Page 12 of 12 displayed.");
});

test("announces a page when the total is not available", () => {
  assert.equal(getPdfPageAnnouncement(3, 0), "PDF page 3 displayed.");
});

test("does not announce invalid page numbers", () => {
  for (const page of [0, -1, 1.5, NaN, Infinity]) {
    assert.equal(
      getPdfPageAnnouncement(page, 10),
      "PDF page information is unavailable.",
    );
  }
});

test("bounds the announced page to the loaded document", () => {
  assert.equal(getPdfPageAnnouncement(99, 12), "Page 12 of 12 displayed.");
});
