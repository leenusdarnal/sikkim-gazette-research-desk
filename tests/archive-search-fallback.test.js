// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const repositoryPath = new URL(
  "../src/lib/server/db/search-repository.ts",
  import.meta.url,
);
const pagePath = new URL("../src/routes/archive/+page.svelte", import.meta.url);
const [repository, page] = await Promise.all([
  readFile(repositoryPath, "utf8"),
  readFile(pagePath, "utf8"),
]);

test("uses metadata-only search when no extracted PDF pages are indexed", () => {
  assert.ok(repository.includes(".from(gazettePages)"));
  assert.ok(repository.includes('searchMode: "metadata_only" as const'));
  assert.ok(repository.includes("ilike(gazetteRecords.title, pattern)"));
  assert.ok(repository.includes("return searchGazetteMetadataOnly(input)"));
});

test("explains that metadata-only results do not include page-text matches", () => {
  assert.ok(page.includes("Metadata-only search is active"));
  assert.ok(page.includes("Extracted PDF page text has not been indexed yet"));
  assert.ok(page.includes("matched-page links are not available"));
});
