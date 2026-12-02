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
  assert.ok(viewer.includes('aria-label={"Gazette PDF page " + pageNumber}'));
  assert.ok(viewer.includes('aria-hidden="true"'));
});
