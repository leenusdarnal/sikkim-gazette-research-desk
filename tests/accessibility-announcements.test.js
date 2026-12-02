// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(
  new URL("../src/routes/+page.svelte", import.meta.url),
  "utf8",
);

test("announces search result count changes politely", () => {
  assert.match(
    page,
    /role="status"\s+aria-live="polite"\s+aria-atomic="true"/,
  );
  assert.match(page, /\{records\.length\} records on this page/);
});

test("exposes current saved and recent counts in toggle labels", () => {
  assert.ok(page.includes("aria-label="));
  assert.ok(page.includes("Saved Gazettes ("));
  assert.ok(page.includes("savedRecords.length"));
  assert.ok(page.includes("Recent searches ("));
  assert.ok(page.includes("recentSearches.length"));
});
