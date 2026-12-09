import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const repositoryPath = new URL(
  "../src/lib/server/db/search-repository.ts",
  import.meta.url,
);
const pagePath = new URL("../src/routes/archive/+page.svelte", import.meta.url);
const homepagePath = new URL("../src/routes/+page.svelte", import.meta.url);
const [repository, page, homepage] = await Promise.all([
  readFile(repositoryPath, "utf8"),
  readFile(pagePath, "utf8"),
  readFile(homepagePath, "utf8"),
]);

test("searches Gazette metadata directly without PDF page-text tables", () => {
  assert.ok(repository.includes('searchMode: "metadata_only" as const'));
  assert.ok(
    repository.includes("ilike(gazetteRecords.gazetteNumber, pattern)"),
  );
  assert.ok(repository.includes("ilike(gazetteRecords.title, pattern)"));
  assert.ok(repository.includes("ilike(gazetteRecords.department, pattern)"));
  assert.ok(
    repository.includes("ilike(gazetteRecords.classification, pattern)"),
  );
  assert.ok(!repository.includes("gazettePages"));
  assert.ok(!repository.includes("documentTextExtractions"));
});

test("presents metadata-only search as the normal archive experience", () => {
  assert.ok(page.includes("Search Gazette metadata"));
  assert.ok(!page.includes("Metadata-only search is active"));
  assert.ok(!page.includes("Extracted PDF page text has not been indexed yet"));
  assert.ok(!page.includes("matched-page links are not available"));
});

test("homepage explains the metadata-only indexed archive accurately", () => {
  assert.ok(homepage.includes("Gazette metadata already collected in this"));
  assert.ok(homepage.includes("database."));
  assert.ok(!homepage.includes("full-text and page-level search"));
});
