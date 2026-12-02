// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { sanitizeRecentSearches } from "../src/lib/gazette-recent-searches.js";

function item(query, overrides = {}) {
  return {
    query,
    label: "Excise Department",
    searchedAt: "2026-12-02T10:00:00.000Z",
    ...overrides,
  };
}

test("retains only known filters and resets replay to the first page", () => {
  const result = sanitizeRecentSearches([
    item(
      "deptId=77&ClassificationID=11&SearchTerm=order&SDate=2026-11-27&PageNo=12&unexpected=1",
    ),
  ]);

  assert.deepEqual(result, [
    {
      query:
        "deptId=77&ClassificationID=11&SearchTerm=order&SDate=2026-11-27&PageNo=1",
      label: "Excise Department",
      searchedAt: "2026-12-02T10:00:00.000Z",
    },
  ]);
});

test("normalizes whitespace and removes duplicate recent searches", () => {
  const result = sanitizeRecentSearches([
    item("deptId=77&ClassificationID=0&SearchTerm=appointment+++order"),
    item("deptId=77&ClassificationID=0&SearchTerm=appointment+order"),
  ]);

  assert.equal(result.length, 1);
  assert.equal(
    result[0].query,
    "deptId=77&ClassificationID=0&SearchTerm=appointment+order&SDate=&PageNo=1",
  );
});

test("rejects malformed filters, dates, search lengths and timestamps", () => {
  assert.deepEqual(
    sanitizeRecentSearches([
      item("deptId=abc"),
      item("ClassificationID=9999"),
      item("SearchTerm=" + "x".repeat(121)),
      item("SDate=2026-02-30"),
      item("deptId=1", { searchedAt: "not-a-date" }),
      { query: 5, label: "bad", searchedAt: "2026-12-02" },
    ]),
    [],
  );
});

test("caps labels, limits history to ten and handles malformed storage", () => {
  const values = Array.from({ length: 12 }, (_, index) =>
    item("deptId=" + index, { label: "x".repeat(300) }),
  );
  const result = sanitizeRecentSearches(values);

  assert.equal(result.length, 10);
  assert.equal(result[0].label.length, 240);
  assert.deepEqual(sanitizeRecentSearches(null), []);
  assert.deepEqual(sanitizeRecentSearches({}), []);
});
