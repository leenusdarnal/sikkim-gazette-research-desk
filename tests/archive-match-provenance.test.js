import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const repository = await readFile(
  new URL("../src/lib/server/db/search-repository.ts", import.meta.url),
  "utf8",
);
const archivePage = await readFile(
  new URL("../src/routes/archive/+page.svelte", import.meta.url),
  "utf8",
);
const schema = await readFile(
  new URL("../src/lib/server/db/schema.ts", import.meta.url),
  "utf8",
);
const migration = await readFile(
  new URL(
    "../database/migrations/0003_metadata_only_indexing.sql",
    import.meta.url,
  ),
  "utf8",
);

test("archive search queries Gazette metadata only", () => {
  assert.match(repository, /ilike\(gazetteRecords\.gazetteNumber/);
  assert.match(repository, /ilike\(gazetteRecords\.title/);
  assert.match(repository, /ilike\(gazetteRecords\.department/);
  assert.match(repository, /ilike\(gazetteRecords\.classification/);
  assert.match(repository, /searchMode: "metadata_only"/);
  assert.doesNotMatch(
    repository,
    /gazettePages|documentTextExtractions|extractedText/,
  );
  assert.doesNotMatch(schema, /gazettePages|documentTextExtractions/);
});

test("migration removes legacy PDF text and extraction tables only", () => {
  assert.match(migration, /DROP TABLE IF EXISTS document_text_extractions/);
  assert.match(migration, /DROP TABLE IF EXISTS gazette_pages/);
  assert.doesNotMatch(
    migration,
    /DROP TABLE.*(gazette_records|source_documents|gazette_record_documents)/,
  );
});

test("archive UI presents metadata-only indexing as the intended search mode", () => {
  assert.match(archivePage, /Search Gazette metadata/);
  assert.doesNotMatch(archivePage, /Metadata-only search is active/);
  assert.doesNotMatch(
    archivePage,
    /Extracted PDF page text has not been indexed yet/,
  );
});
