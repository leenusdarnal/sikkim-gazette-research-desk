// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pagePath = new URL("../src/routes/+page.svelte", import.meta.url);
const page = await readFile(pagePath, "utf8");

test("announces search result count changes politely", () => {
  assert.ok(page.includes('role="status"'));
  assert.ok(page.includes('aria-live="polite"'));
  assert.ok(page.includes('aria-atomic="true"'));
  assert.ok(page.includes("{records.length}"));
  assert.ok(page.includes('{records.length === 1 ? "record" : "records"}'));
  assert.ok(page.includes("on this page"));
});

test("exposes current saved and recent counts in toggle labels", () => {
  assert.ok(page.includes("Saved Gazettes ("));
  assert.ok(page.includes("savedRecords.length"));
  assert.ok(page.includes("Recent searches ("));
  assert.ok(page.includes("recentSearches.length"));
});
