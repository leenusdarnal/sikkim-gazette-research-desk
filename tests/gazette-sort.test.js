// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { sortGazetteRecords } from "../src/lib/gazette-sort.js";

const records = [
  { gazetteNumber: "10", title: "Second", date: "27 Nov 2026" },
  { gazetteNumber: "2", title: "Alpha", date: "2025-08-10" },
  { gazetteNumber: "1", title: "Beta", date: "invalid" },
  { gazetteNumber: "", title: "Gamma", date: "01 Jan 2026" },
];

test("sorts by date in both directions and keeps undated records last", () => {
  assert.deepEqual(
    sortGazetteRecords(records, "newest").map((record) => record.gazetteNumber),
    ["10", "", "2", "1"],
  );
  assert.deepEqual(
    sortGazetteRecords(records, "oldest").map((record) => record.gazetteNumber),
    ["2", "", "10", "1"],
  );
});

test("sorts Gazette numbers naturally and titles alphabetically", () => {
  assert.deepEqual(
    sortGazetteRecords(records, "number").map((record) => record.gazetteNumber),
    ["1", "2", "10", ""],
  );
  assert.deepEqual(
    sortGazetteRecords(records, "title").map((record) => record.title),
    ["Alpha", "Beta", "Gamma", "Second"],
  );
});

test("does not mutate input and keeps stable order for equal values", () => {
  const input = [
    { gazetteNumber: "4", title: "A", date: "01 Jan 2026" },
    { gazetteNumber: "4", title: "A", date: "01 Jan 2026" },
  ];
  const sorted = sortGazetteRecords(input, "newest");
  assert.notEqual(sorted, input);
  assert.deepEqual(input, [
    { gazetteNumber: "4", title: "A", date: "01 Jan 2026" },
    { gazetteNumber: "4", title: "A", date: "01 Jan 2026" },
  ]);
  assert.deepEqual(sorted, input);
});
