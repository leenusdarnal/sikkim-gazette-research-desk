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
  assert.ok(page.includes("relation.evidenceNote"));
  assert.doesNotMatch(page, /href=\{safeArchiveEvidenceUrl/);
  assert.doesNotMatch(page, /href=\{relation\.evidenceUrl/);
});

test("shows original official PDFs without rendering or persisting page text", () => {
  assert.ok(page.includes('aria-labelledby="source-documents-heading"'));
  assert.ok(page.includes("Official source documents"));
  assert.ok(page.includes("document.sourcePdfUrl"));
  assert.match(page, /PDF contents are\s+not copied/);
  assert.ok(!page.includes("document.pages as page"));
  assert.ok(!page.includes("page.extractedText"));
  assert.ok(!page.includes("page.pageNumber"));
});

test("provides an empty source-document list when archive data is unavailable", () => {
  assert.ok(server.includes("documents: []"));
  assert.ok(server.includes("pages: []"));
  assert.ok(server.includes("archiveUnavailable: true"));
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

test(
  "opens the primary official PDF in the in-app reader for metadata comparison",
  () => {
    assert.ok(page.includes("async function openDocumentReader()"));
    assert.ok(
      page.includes('import("#lib/components/GazettePdfViewer.svelte")'),
    );
    assert.ok(page.includes("Read & compare PDF in app"));
    assert.ok(page.includes("record={selectedRecord}"));
    assert.ok(page.includes('aria-label="Loading document reader"'));
    assert.ok(page.includes("Open official PDF in new tab"));
  },
);
