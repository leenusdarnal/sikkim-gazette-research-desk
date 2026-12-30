import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const report = await readFile(
  new URL("../src/lib/components/ReportProblem.svelte", import.meta.url),
  "utf8",
);
const styles = await readFile(
  new URL("../src/app.css", import.meta.url),
  "utf8",
);
const home = await readFile(
  new URL("../src/routes/+page.svelte", import.meta.url),
  "utf8",
);
const archive = await readFile(
  new URL("../src/routes/archive/+page.svelte", import.meta.url),
  "utf8",
);

test("mobile report action uses a dedicated full-width bottom bar", () => {
  assert.match(report, /fixed inset-x-0 bottom-0[\s\S]*?sm:hidden/);
  assert.match(report, /Report a problem/);
  assert.match(report, /aria-label="Report a problem"/);
  assert.ok(styles.includes("@media (max-width: 639px)"));
  assert.ok(
    styles.includes(
      "padding-bottom: calc(4.5rem + env(safe-area-inset-bottom))",
    ),
  );
});

test("desktop report action remains a floating labelled control", () => {
  assert.match(report, /fixed bottom-4 right-4 z-40 hidden sm:block/);
  assert.equal(report.includes("right-3 z-40"), false);
});

test("mobile search placeholders are concise on both search pages", () => {
  assert.ok(
    home.includes('placeholder="Title, Gazette number or notification…"'),
  );
  assert.ok(
    archive.includes('placeholder="Gazette number, title or department…"'),
  );
  assert.equal(
    home.includes(
      'placeholder="Search by title, Gazette number, notification or rule…"',
    ),
    false,
  );
});
