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
  assert.match(
    viewer,
    /<canvas\s+bind:this=\{canvas\}\s+role="img"\s+aria-label=\{"Gazette PDF page " \+ pageNumber\}/,
  );
});
