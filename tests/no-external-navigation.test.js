import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const componentRoots = ["src/routes", "src/lib/components"];

function collectSvelteFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return collectSvelteFiles(path);
    return entry.isFile() && path.endsWith(".svelte") ? [path] : [];
  });
}

test("all application navigation stays inside Gazette Desk", () => {
  const files = componentRoots.flatMap(collectSvelteFiles);
  assert.ok(files.length > 0, "Expected to inspect application components");

  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(
      source,
      /\btarget\s*=\s*["_']_blank["']/i,
      file + " must not open external tabs",
    );
    assert.doesNotMatch(
      source,
      /\bhref\s*=\s*["']https?:\/\//i,
      file + " must not contain a hard-coded external link",
    );
    assert.doesNotMatch(
      source,
      /\bhref\s*=\s*\{\s*(?:record|data\.record)\.(?:pdfUrl|sourceUrl)\s*\}/i,
      file + " must route source documents through same-origin app endpoints",
    );
  }
});
