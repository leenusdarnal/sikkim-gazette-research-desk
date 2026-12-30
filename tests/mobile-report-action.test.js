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

test("mobile report action is a compact floating icon, not a bottom strip", () => {
  assert.match(
    report,
    /fixed bottom-\[calc\(env\(safe-area-inset-bottom\)\+0\.75rem\)\] right-3 z-40 sm:hidden/,
  );
  assert.match(report, /grid size-10 place-items-center rounded-full/);
  assert.match(report, /aria-label="Report a problem"/);
  assert.equal(report.includes("fixed inset-x-0 bottom-0"), false);
  assert.ok(styles.includes("@media (max-width: 639px)"));
  assert.ok(
    styles.includes(
      "padding-bottom: calc(3.5rem + env(safe-area-inset-bottom))",
    ),
  );
});

test("desktop report action remains a floating labelled control", () => {
  assert.match(report, /fixed bottom-4 right-4 z-40 hidden sm:block/);
});

test("homepage and archive both use the same shared responsive header", () => {
  assert.ok(home.includes('<GazetteSectionHeader active="search">'));
  assert.ok(archive.includes("<GazetteSectionHeader"));
  assert.ok(home.includes("{#snippet actions()}"));
});
