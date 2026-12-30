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
  assert.match(viewer, /event\.key === "Escape"[\s\S]*?onClose\(\)/);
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
  assert.match(archive, /Filters and sorting/);
  assert.doesNotMatch(archive, /<details[\\s\\S]*?name="department"/);
  assert.match(archive, /name="department"/);
  assert.match(archive, /name="classification"/);
  assert.match(archive, /name="dateFrom"/);
  assert.match(archive, /name="dateTo"/);
});

test("record links use colour and surface hover feedback rather than underline-only feedback", () => {
  assert.match(archive, /hover:text-\\[var\\(--accent\\)\\]/);
  assert.doesNotMatch(archive, /hover:underline/);
  assert.match(detail, /hover:bg-\\[var\\(--surface-soft\\)\\]/);
  assert.doesNotMatch(detail, /hover:underline/);
});

test("PDF page actions name their destination and text extraction is secondary", () => {
  assert.match(viewer, />Previous page<\\/button/);
  assert.match(viewer, />Next page<\\/button/);
  assert.match(viewer, /aria-label="PDF page navigation"/);
  assert.match(viewer, /aria-label="PDF zoom and text extraction controls"/);
  assert.match(
    viewer,
    /bg-\\[var\\(--surface-soft\\)\\][\\s\\S]*?Extracting…/,
  );
});
