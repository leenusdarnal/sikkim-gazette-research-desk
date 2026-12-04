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

test(
  "contains PDF viewer keyboard focus and restores it on close",
  () => {
    assert.ok(viewer.includes('role="dialog"'));
    assert.ok(viewer.includes('aria-modal="true"'));
    assert.ok(viewer.includes("getFocusTrapDestination("));
    assert.ok(viewer.includes("dialogElement ?? null"));
    assert.ok(viewer.includes('event.key === "Escape"'));
    assert.ok(viewer.includes('?.focus();'));
    assert.ok(
      viewer.includes(
        "previouslyFocusedElement.focus({ preventScroll: true })",
      ),
    );
  },
);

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
