// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pagePath = new URL(
  "../src/routes/gazette/[id]/+page.svelte",
  import.meta.url,
);
const page = await readFile(pagePath, "utf8");
const serverPath = new URL(
  "../src/routes/gazette/[id]/+page.server.ts",
  import.meta.url,
);
const server = await readFile(serverPath, "utf8");

test("provides an accessible breadcrumb back to the indexed archive", () => {
  assert.ok(page.includes('<nav aria-label="Breadcrumb">'));
  assert.ok(page.includes('href="/archive"'));
  assert.ok(page.includes('aria-current="page"'));
});

test("explains the provenance and verification state of related Gazette links", () => {
  assert.ok(page.includes('aria-labelledby="related-records-heading"'));
  assert.ok(page.includes("recorded Gazette relationship evidence"));
  assert.ok(page.includes("not inferred from similar titles or search terms"));
  assert.ok(
    page.includes('aria-label={relation.relationshipType.replaceAll("_", " ")'),
  );
  assert.ok(page.includes('"Verified relationship"'));
  assert.ok(page.includes('"Unverified suggestion"'));
  assert.ok(
    page.includes("Related record is not present in the current index."),
  );
  assert.ok(page.includes("Relationship evidence"));
});

test("groups extracted pages by their linked source PDF", () => {
  assert.ok(page.includes('aria-labelledby="extracted-pages-heading"'));
  assert.ok(page.includes("data.documents.length"));
  assert.ok(page.includes("data.documents as document"));
  assert.ok(page.includes("document.pages as page"));
  assert.ok(page.includes("Primary Gazette PDF"));
  assert.ok(page.includes("Open this source PDF"));
  assert.ok(
    page.includes(
      "No extracted page text is available for this source PDF yet.",
    ),
  );
});

test("uses the page's own source PDF in page links and citations", () => {
  assert.ok(page.includes("href={page.sourcePdfUrl +"));
  assert.ok(page.includes('"#page="'));
  assert.ok(page.includes("copyCitation("));
  assert.ok(page.includes("page.sourcePdfUrl"));
  assert.ok(page.includes("page.pageNumber"));
  assert.ok(page.includes("sourcePdfUrl = record.sourcePdfUrl"));
  assert.ok(page.includes("pdfUrl: sourcePdfUrl"));
  assert.ok(page.includes("document.documentId"));
  assert.ok(page.includes("page.pageNumber"));
  assert.ok(page.includes('"extracted-page-"'));
});

test("provides an empty source-document list when archive data is unavailable", () => {
  assert.ok(server.includes("documents: []"));
  assert.ok(server.includes("pages: []"));
  assert.ok(server.includes("archiveUnavailable: true"));
});

test("loads the page cap independently for every linked source PDF", async () => {
  const repositoryPath = new URL(
    "../src/lib/server/db/search-repository.ts",
    import.meta.url,
  );
  const repository = await readFile(repositoryPath, "utf8");
  const pageQuery = repository.slice(
    repository.indexOf("const pageRows ="),
    repository.indexOf("// Prefer the richest extracted text"),
  );

  assert.ok(pageQuery.includes("count(distinct page_limit.page_number)"));
  assert.ok(pageQuery.includes("page_limit.document_id ="));
  assert.ok(pageQuery.includes("page_limit.page_number <="));
  assert.ok(pageQuery.includes(") <= 200"));
  assert.ok(!pageQuery.includes(".limit(200)"));
  assert.ok(pageQuery.includes("asc(gazettePages.documentId)"));
});

test("orders recorded Gazette relationships deterministically", async () => {
  const repositoryPath = new URL(
    "../src/lib/server/db/search-repository.ts",
    import.meta.url,
  );
  const repository = await readFile(repositoryPath, "utf8");
  const relationQuery = repository.slice(
    repository.indexOf("const relationRows ="),
    repository.indexOf("const relatedIds ="),
  );

  assert.ok(relationQuery.includes("asc(gazetteRelations.relationshipType)"));
  assert.ok(relationQuery.includes("asc(gazetteRelations.fromRecordId)"));
  assert.ok(relationQuery.includes("asc(gazetteRelations.toRecordId)"));
});
