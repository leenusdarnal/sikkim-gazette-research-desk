import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sourcePath = new URL(
  "../src/lib/server/db/document-text-repository.ts",
  import.meta.url,
);
const source = await readFile(sourcePath, "utf8");

const requiredFragments = [
  "WITH owned_lease AS MATERIALIZED",
  "FOR UPDATE",
  "status = 'processing'",
  "valid_progress AS MATERIALIZED",
  "upserted_pages AS (",
  "WHERE EXISTS (SELECT 1 FROM valid_progress)",
  "ON CONFLICT (document_id, page_number",
  "saved_progress AS (",
  "database.execute(sql",
  "const pageNumbers = new Set",
  "pageNumbers.size !== pages.length",
  "page.pageNumber !== nextPage - pages.length + index",
  "nextPage > pageCount + 1",
  "pagesExtracted < pages.length",
  "charactersExtracted < batchCharacters",
  "next_page + (SELECT count(*) FROM page_input)",
  "pages_extracted + (SELECT count(*) FROM page_input)",
  "characters_extracted + COALESCE(",
  "page_count IS NULL OR page_count =",
  "AND EXISTS (SELECT 1 FROM valid_progress)",
  "The Gazette extraction page batch is invalid",
];

test("fences atomic extraction writes and validates page progress", () => {
  for (const fragment of requiredFragments) {
    assert.ok(
      source.includes(fragment),
      `Missing extraction safeguard: ${fragment}`,
    );
  }
});
