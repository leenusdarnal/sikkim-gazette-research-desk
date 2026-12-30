// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { getPdfViewportScale } from "../src/lib/pdf-fit-scale.js";

const viewer = await readFile(
  new URL("../src/lib/components/GazettePdfViewer.svelte", import.meta.url),
  "utf8",
);

test("fits PDF pages to narrow screens before applying the zoom multiplier", () => {
  const mobileFit = getPdfViewportScale(612, 360, 1);
  const mobileZoom = getPdfViewportScale(612, 360, 1.5);
  const desktopFit = getPdfViewportScale(612, 1000, 1.15);

  assert.ok(mobileFit < 1);
  assert.ok(mobileZoom > mobileFit);
  assert.ok(mobileZoom < 1);
  assert.equal(desktopFit, 1.15);
});

test("returns a safe default for invalid PDF dimensions", () => {
  assert.equal(getPdfViewportScale(0, 360, 1.15), 1);
  assert.equal(getPdfViewportScale(612, 0, 1.15), 1);
  assert.equal(getPdfViewportScale(Number.NaN, 360, 1.15), 1);
  assert.equal(getPdfViewportScale(612, 360, Number.NaN), 1);
});

test("keeps mobile page navigation in one compact row", () => {
  assert.ok(
    viewer.includes(
      "flex w-full min-w-0 flex-nowrap items-center justify-between",
    ),
  );
  assert.ok(viewer.includes('<span class="sm:hidden">Previous</span>'));
  assert.ok(viewer.includes('<span class="sm:hidden">Next</span>'));
  assert.ok(viewer.includes('aria-label="Current PDF page number"'));
});

test("keeps zoom and document search controls in a single mobile row", () => {
  assert.ok(
    viewer.includes(
      "flex w-full min-w-0 flex-nowrap items-center justify-between",
    ),
  );
  assert.ok(
    viewer.includes('aria-label="PDF zoom and text extraction controls"'),
  );
  assert.ok(viewer.includes("Search document"));
  assert.ok(viewer.includes('aria-label="Zoom out"'));
  assert.ok(viewer.includes('aria-label="Zoom in"'));
});

test("re-renders the PDF when the available page width changes", () => {
  assert.ok(viewer.includes("bind:this={pageFrame}"));
  assert.ok(viewer.includes("new ResizeObserver"));
  assert.ok(viewer.includes("resizeObserver.observe(pageFrame)"));
  assert.ok(viewer.includes("resizeObserver?.disconnect()"));
  const renderPage = viewer.slice(
    viewer.indexOf("async function renderPage()"),
    viewer.indexOf("async function retryRender()"),
  );
  assert.ok(renderPage.includes("getPdfViewportScale("));
  assert.ok(renderPage.includes("baseViewport.width,"));
  assert.ok(renderPage.includes("availableWidth,"));
  assert.ok(renderPage.includes("requestedZoom,"));

});
