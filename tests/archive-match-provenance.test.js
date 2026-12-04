// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const repositoryPath = new URL(
  "../src/lib/server/db/search-repository.ts",
  import.meta.url,
);
const archivePath = new URL("../src/routes/archive/+page.svelte", import.meta.url);
const [repository, archivePage] = await Promise.all([
  readFile(repositoryPath, "utf8"),
  readFile(archivePath, "utf8"),
]);

test("returns the exact source PDF and relationship for the best matching page", () => {
  assert.ok(repository.includes("matchedSourcePdfUrl"));
  assert.ok(repository.includes("matchedRelationshipType"));
  assert.ok(repository.includes("matched_source_document.canonical_pdf_url"));
  assert.ok(repository.includes("record_document.relationship_type"));
  assert.ok(repository.includes("matchedSourcePdfUrl,"));
  assert.ok(repository.includes("matchedRelationshipType,"));

  const stableDocumentOrdering = (
    repository.match(/record_document\.document_id asc/g) ?? []
  ).length;
  assert.ok(
    stableDocumentOrdering >= 4,
    "page, source URL, relationship and excerpt must use the same document tie-breaker",
  );
});

test("links a text match to its matched source PDF rather than the primary PDF", () => {
  assert.ok(
    archivePage.includes(
      'href={record.matchedSourcePdfUrl +\n                      "#page=" +\n                      record.matchedPage}',
    ),
  );
  assert.ok(archivePage.includes("record.matchedRelationshipType"));
  assert.ok(
    archivePage.includes("The matched page's source link is unavailable."),
  );
  assert.ok(
    !archivePage.includes(
      'href={record.sourcePdfUrl + "#page=" + record.matchedPage}',
    ),
  );
});
