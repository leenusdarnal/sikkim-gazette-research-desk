// @ts-nocheck
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { buildIndexedArchiveHref } from "../src/lib/live-search-navigation.js";

const home = await readFile(
  new URL("../src/routes/+page.svelte", import.meta.url),
  "utf8",
);

test(
  "carries every live-search filter into a globally paginated archive search",
  () => {
    const href = buildIndexedArchiveHref({
      query: "  water   amendment ",
      department: "Home Department",
      classification: "State Acts/Ordinance",
      date: "2026-11-27",
      sort: "oldest",
    });
    const url = new URL(href, "https://gazette-desk.test");

    assert.equal(url.pathname, "/archive");
    assert.equal(url.searchParams.get("q"), "water amendment");
    assert.equal(url.searchParams.get("department"), "Home Department");
    assert.equal(
      url.searchParams.get("classification"),
      "State Acts/Ordinance",
    );
    assert.equal(url.searchParams.get("dateFrom"), "2026-11-27");
    assert.equal(url.searchParams.get("dateTo"), "2026-11-27");
    assert.equal(url.searchParams.get("page"), "1");
    assert.equal(url.searchParams.get("pageSize"), "20");
    assert.equal(url.searchParams.get("sort"), "oldest");
  },
);

test("omits inactive filters and falls back to a supported global sort", () => {
  const url = new URL(
    buildIndexedArchiveHref({ sort: "unexpected" }),
    "https://gazette-desk.test",
  );

  assert.equal(url.searchParams.has("q"), false);
  assert.equal(url.searchParams.has("department"), false);
  assert.equal(url.searchParams.has("classification"), false);
  assert.equal(url.searchParams.has("dateFrom"), false);
  assert.equal(url.searchParams.has("dateTo"), false);
  assert.equal(url.searchParams.get("sort"), "newest");
});

test(
  "live results identify page-local sorting and offer global archive sorting",
  () => {
    assert.ok(home.includes("Sort this page"));
    assert.ok(home.includes('href={indexedArchiveHref}'));
    assert.ok(home.includes("Filter &amp; sort all indexed matches"));
  },
);
