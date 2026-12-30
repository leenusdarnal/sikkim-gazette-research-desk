import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(
  new URL("../src/routes/+page.svelte", import.meta.url),
  "utf8",
);
const viewer = await readFile(
  new URL("../src/lib/components/GazettePdfViewer.svelte", import.meta.url),
  "utf8",
);
const archive = await readFile(
  new URL("../src/routes/archive/+page.svelte", import.meta.url),
  "utf8",
);
const sectionHeader = await readFile(
  new URL("../src/lib/components/GazetteSectionHeader.svelte", import.meta.url),
  "utf8",
);
const detail = await readFile(
  new URL("../src/routes/gazette/[id]/+page.svelte", import.meta.url),
  "utf8",
);
const styles = await readFile(
  new URL("../src/app.css", import.meta.url),
  "utf8",
);

test("primary navigation and main content have keyboard skip navigation", () => {
  assert.match(page, /href="#main-content"[^>]*>Skip to main content/s);
  assert.match(page, /<main[\s\S]*?id="main-content"/);
  assert.match(page, /aria-label="Main navigation"/);
});

test("search and every advanced filter expose a programmatic label", () => {
  assert.match(page, /aria-label="Search Gazette records"/);
  assert.match(page, /<label[^>]*>[\s\S]*?Department[\s\S]*?<select/);
  assert.match(page, /<label[^>]*>[\s\S]*?Classification[\s\S]*?<select/);
  assert.match(page, /<label[^>]*>[\s\S]*?Gazette date[\s\S]*?<input/);
  assert.match(page, /aria-label="Sort Gazette records on this page"/);
});

test("search progress, results and errors are exposed as status messages", () => {
  assert.match(page, /role="alert"/);
  assert.match(page, /role="status"[^>]*aria-live="polite"/);
  assert.match(page, /aria-live="polite"[^>]*aria-atomic="true"/);
  assert.match(page, /aria-label="Retrieving Gazette records"/);
});

test("PDF viewer is a named modal with keyboard escape and tab containment", () => {
  assert.match(viewer, /role="dialog"/);
  assert.match(viewer, /aria-modal="true"/);
  assert.match(viewer, /aria-labelledby="pdf-title"/);
  assert.match(viewer, /id="pdf-title"/);
  assert.match(viewer, /onkeydown={handleDialogKeydown}/);
  assert.match(viewer, /event\.key === "Escape"[\s\S]*?closeViewer\(\)/);
  assert.match(viewer, /event\.key === "Tab"/);
  assert.match(viewer, /getFocusTrapDestination/);
  assert.match(viewer, /previouslyFocusedElement\.focus/);
  assert.match(viewer, /aria-label="Close document viewer"/);
});

test("visible keyboard focus and reduced-motion preferences remain supported", () => {
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /outline:\s*3px solid/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /scroll-behavior:\s*auto/);
  assert.match(styles, /animation-duration:\s*0\.01ms/);
  assert.match(styles, /transition-duration:\s*0\.01ms/);
});

test("the layout supports narrow 320 CSS-pixel viewports without a larger minimum width", () => {
  assert.match(styles, /html\s*\{[^}]*min-width:\s*320px/s);
  assert.match(styles, /body\s*\{[^}]*min-width:\s*320px/s);
});

test("archive refinements remain visible without a disclosure interaction", () => {
  assert.match(archive, /aria-labelledby="archive-refinements-title"/);
  assert.match(archive, /id="archive-refinements-title"/);
  assert.ok(archive.includes("Filters and sorting"));
  assert.equal(archive.includes("<details"), false);
  assert.ok(archive.includes('name="department"'));
  assert.ok(archive.includes('name="classification"'));
  assert.ok(archive.includes('name="dateFrom"'));
  assert.ok(archive.includes('name="dateTo"'));
});

test("record links use colour and surface hover feedback rather than underline-only feedback", () => {
  assert.ok(archive.includes("hover:text-[var(--accent)]"));
  assert.equal(archive.includes("hover:underline"), false);
  const relatedRecordLink = detail.slice(
    detail.indexOf("{#if relation.relatedRecord}"),
    detail.indexOf("{:else}", detail.indexOf("{#if relation.relatedRecord}")),
  );
  assert.ok(relatedRecordLink.includes("hover:bg-[var(--surface-soft)]"));
  assert.equal(relatedRecordLink.includes("hover:underline"), false);
});

test("live search failures offer a retry without discarding current filters", () => {
  assert.ok(page.includes('"Retry search"'));
  assert.ok(page.includes("onclick={() => search(page)}"));
  assert.ok(page.includes("filters are kept"));
});

test("PDF reader content remains reachable on short mobile viewports", () => {
  assert.ok(
    viewer.includes("grid-rows-[minmax(18rem,auto)_minmax(16rem,auto)]"),
  );
  assert.ok(
    viewer.includes("overflow-y-auto lg:grid-cols-[minmax(0,1fr)_360px]"),
  );
  assert.ok(viewer.includes("min-h-[18rem]"));
  assert.ok(viewer.includes("min-h-[16rem]"));
});

test("high contrast and long record content have resilient global styling", () => {
  assert.ok(styles.includes("@media (prefers-contrast: more)"));
  assert.ok(styles.includes("overflow-wrap: anywhere"));
  assert.ok(styles.includes("outline-width: 4px"));
});

test("PDF page actions name their destination and text extraction is secondary", () => {
  assert.ok(viewer.includes('<span class="sm:hidden">Previous</span>'));
  assert.match(viewer, /class="hidden sm:inline"\s*>Previous page<\/span/);
  assert.ok(viewer.includes('<span class="sm:hidden">Next</span>'));
  assert.match(viewer, /class="hidden sm:inline"\s*>Next page<\/span/);
  assert.ok(viewer.includes('aria-label="PDF page navigation"'));
  assert.ok(
    viewer.includes('aria-label="PDF zoom and text extraction controls"'),
  );
  assert.ok(viewer.includes("bg-[var(--surface-soft)]"));
});

test("live search source labels remain distinct from indexed archive", () => {
  assert.ok(page.includes("LIVE OFFICIAL PORTAL"));
  assert.ok(page.includes("LIVE OFFICIAL PORTAL RESULTS"));
  assert.ok(page.includes(">Live search</a"));
  assert.ok(page.includes("Use the Indexed archive for records"));
  assert.ok(page.includes("already collected by Gazette Desk."));
  assert.equal(page.includes("ARCHIVE SEARCH"), false);
  assert.ok(page.includes("LIVE SOURCE"));
});

test("failed live searches clear stale results and separate validation errors", () => {
  assert.ok(
    page.includes(
      'errorKind = response.status === 400 ? "validation" : "source"',
    ),
  );
  assert.ok(page.includes("records = [];"));
  assert.ok(page.includes("page = 1;"));
  assert.ok(page.includes("hasNextPage = false;"));
  assert.ok(page.includes('errorKind === "validation"'));
  assert.ok(page.includes("Correct the date or filter value"));
  assert.ok(page.includes("run the search again."));
});

test("live result count uses singular grammar for one record", () => {
  assert.ok(page.includes("{records.length}"));
  assert.ok(page.includes('{records.length === 1 ? "record" : "records"}'));
  assert.ok(page.includes("on this page"));
});

test("recent search labels omit unset department and classification placeholders", () => {
  assert.ok(page.includes('params.get("deptId") !== "0"'));
  assert.ok(page.includes('params.get("ClassificationID") !== "0"'));
  assert.ok(page.includes("label: recentSearchLabel(item.query)"));
  assert.ok(page.includes("formatTimestamp(item.searchedAt)"));
});

test("detail records can be saved and verification timestamps are unambiguous", () => {
  assert.ok(detail.includes("Save Gazette"));
  assert.ok(detail.includes('localStorage.setItem("gazette-desk-saved"'));
  assert.ok(detail.includes("formatVerifiedAt(data.record.lastVerifiedAt)"));
  assert.ok(detail.includes('month: "short"'));
  assert.ok(detail.includes('minute: "2-digit"'));
});

test("duplicate primary PDF action is not repeated in source document list", () => {
  assert.ok(detail.includes("data.documents.filter("));
  assert.ok(
    detail.includes("document.sourcePdfUrl !== data.record?.sourcePdfUrl"),
  );
  assert.ok(detail.includes("{#if additionalDocuments.length === 0}"));
  assert.ok(
    detail.includes("{#each additionalDocuments as document, documentIndex}"),
  );
  assert.equal(detail.includes("Same as primary PDF above"), false);
  assert.ok(detail.includes('target="_blank"'));
});

test("archive pagination renders non-links at its boundaries", () => {
  assert.ok(archive.includes('aria-label="Previous results page unavailable"'));
  assert.ok(archive.includes('aria-label="Next results page unavailable"'));
  assert.ok(archive.includes("{#if data.page <= 1}"));
  assert.ok(archive.includes("{#if data.page >= totalPages}"));
});

test("official PDF actions open in a new tab and have clear labels", () => {
  assert.ok(page.includes("Open official PDF"));
  assert.ok(archive.includes("Open official PDF"));
  assert.ok(detail.includes("Open official PDF in new tab"));
  assert.ok(page.includes('href={"/api/pdf?url="'));
  assert.ok(archive.includes('href={"/api/pdf?url="'));
  for (const source of [page, archive, detail]) {
    assert.ok(source.includes('target="_blank"'));
    assert.ok(source.includes('rel="noopener noreferrer"'));
  }
});

test("archive and detail navigation uses a dedicated mobile navigation row", () => {
  assert.ok(sectionHeader.includes("flex-wrap"));
  assert.ok(sectionHeader.includes("sm:block"));
  assert.ok(sectionHeader.includes("order-last"));
  assert.ok(sectionHeader.includes("w-full"));
  assert.ok(sectionHeader.includes("overflow-x-auto"));
  assert.ok(sectionHeader.includes("sm:order-none"));
  assert.ok(sectionHeader.includes("sm:w-auto"));
  assert.ok(sectionHeader.includes('aria-label="Main navigation"'));
  assert.ok(sectionHeader.includes("<ThemeToggle />"));
});

test("homepage header actions stay grouped above the mobile navigation", () => {
  assert.ok(page.includes("justify-between gap-2 px-4 py-3"));
  assert.ok(
    page.includes("order-last flex w-full items-center gap-1 overflow-x-auto"),
  );
  assert.ok(page.includes('class="ml-auto flex shrink-0 items-center gap-1"'));
  assert.ok(page.includes("<ThemeToggle />"));
  assert.ok(page.includes("min-w-0 items-center gap-2 text-inherit"));
});

test("PDF action label uses a literal ampersand", () => {
  assert.ok(page.includes('"Read & search PDF"'));
  assert.equal(page.includes("Read &amp; search PDF"), false);
});
