// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const repositoryPath = new URL(
  "../src/lib/server/db/search-repository.ts",
  import.meta.url,
);
const archivePath = new URL(
  "../src/routes/archive/+page.svelte",
  import.meta.url,
);
const [repository, archivePage] = await Promise.all([
  readFile(repositoryPath, "utf8"),
  readFile(archivePath, "utf8"),
]);

test("returns matched page source provenance", () => {
  assert.ok(repository.includes("matchedSourcePdfUrl"));
  assert.ok(repository.includes("matchedRelationshipType"));
  assert.ok(repository.includes("matched_source_document.canonical_pdf_url"));
  assert.ok(repository.includes("record_document.relationship_type"));
  assert.ok(repository.includes("matchedSourcePdfUrl,"));
  assert.ok(repository.includes("matchedRelationshipType,"));

  const stableDocumentOrdering = (
    repository.match(/record_document[.]document_id asc/g) ?? []
  ).length;
  assert.ok(
    stableDocumentOrdering >= 4,
    "page, source URL, relationship and excerpt use the same document tie-breaker",
  );
  assert.equal(
    (repository.match(/record_document[.]relationship_type asc/g) ?? []).length,
    4,
    "all selected page fields use the same relationship-type tie-breaker",
  );
});

test("links a text match to its actual source PDF", () => {
  assert.ok(archivePage.includes("href={matchHref(record)}"));
  assert.ok(
    archivePage.includes(
      'return record.matchedSourcePdfUrl + "#page=" + record.matchedPage;',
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

test("uses stable sort tie-breakers and nulls-last ordering", () => {
  const sortOrder = repository.slice(
    repository.indexOf("const sortOrder ="),
    repository.indexOf("const rows ="),
  );

  const idOrderingCount = sortOrder.split("asc(gazetteRecords.id)").length - 1;
  const nullsLastCount = sortOrder.split("nulls last").length - 1;
  assert.equal(idOrderingCount, 5);
  assert.equal(nullsLastCount, 5);
});
