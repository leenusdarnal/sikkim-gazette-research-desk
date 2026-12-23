// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const viewerPath = new URL(
  "../src/lib/components/GazettePdfViewer.svelte",
  import.meta.url,
);
const viewer = await readFile(viewerPath, "utf8");

test("exposes the rendered PDF page as a labelled image", () => {
  assert.ok(viewer.includes('role="img"'));
  assert.ok(
    viewer.includes(
      'aria-label={"Gazette PDF page " + pageNumber + " of " + pageCount}',
    ),
  );
  assert.ok(viewer.includes('aria-hidden="true"'));
});

test("provides accessible bounded page navigation and zoom controls", () => {
  assert.ok(viewer.includes('aria-label="Current PDF page number"'));
  assert.ok(viewer.includes('step="1"'));
  assert.ok(viewer.includes("Number.isFinite(next) ? Math.round(next) : 1"));
  assert.ok(viewer.includes("disabled={zoom >= MAX_ZOOM}"));
  assert.ok(viewer.includes('aria-live="polite" aria-atomic="true"'));
});

test("provides accessible controls for document text search results", () => {
  assert.ok(viewer.includes('aria-label="Clear document text search"'));
  assert.ok(
    /aria-label=\{"Go to PDF page "\s*\+\s*match\.page\s*\+\s*" for this text match"\}/.test(
      viewer,
    ),
  );
});

test("waits for the PDF canvas to mount before the first render", () => {
  const pageCount = viewer.indexOf("pageCount = pdfDocument.numPages;");
  const loadingComplete = viewer.indexOf("loading = false;", pageCount);
  const canvasTick = viewer.indexOf("await tick();", loadingComplete);
  const firstRender = viewer.indexOf("await renderPage();", canvasTick);

  assert.ok(pageCount >= 0);
  assert.ok(loadingComplete > pageCount);
  assert.ok(canvasTick > loadingComplete);
  assert.ok(firstRender > canvasTick);
});

test("keeps PDF navigation same-origin and does not load a remote OCR engine", () => {
  assert.ok(viewer.includes('"/api/pdf?url="'));
  assert.equal(viewer.includes("https://"), false);
  assert.equal(viewer.includes('target="_blank"'), false);
  assert.equal(viewer.includes("tesseract"), false);
  assert.equal(viewer.includes("tessdata"), false);
});
