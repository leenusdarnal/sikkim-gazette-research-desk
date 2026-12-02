// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  normalizeArchiveSearchInput,
  splitArchiveSearchSnippet,
} from "../src/lib/archive-search.js";

test("normalizes bounded archive search values and default pagination", () => {
  const result = normalizeArchiveSearchInput(
    new URLSearchParams({
      q: "  Gazette   Excise ",
      department: "Excise Department",
    }),
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, {
    query: "Gazette Excise",
    department: "Excise Department",
    classification: "",
    dateFrom: "",
    dateTo: "",
    page: 1,
    pageSize: 20,
    sort: "relevance",
  });
});

test("rejects overlong search and filter values", () => {
  assert.equal(
    normalizeArchiveSearchInput(new URLSearchParams({ q: "x".repeat(121) })).ok,
    false,
  );
  assert.equal(
    normalizeArchiveSearchInput(
      new URLSearchParams({ department: "x".repeat(301) }),
    ).ok,
    false,
  );
});

test("validates calendar dates, date order and page bounds", () => {
  assert.equal(
    normalizeArchiveSearchInput(new URLSearchParams({ dateFrom: "2026-02-29" }))
      .ok,
    false,
  );
  assert.equal(
    normalizeArchiveSearchInput(
      new URLSearchParams({ dateFrom: "2026-12-31", dateTo: "2026-01-01" }),
    ).ok,
    false,
  );
  assert.equal(
    normalizeArchiveSearchInput(new URLSearchParams({ page: "1001" })).ok,
    false,
  );
  assert.equal(
    normalizeArchiveSearchInput(new URLSearchParams({ pageSize: "51" })).ok,
    false,
  );
});

test("rejects unknown sort modes and malformed parameter containers", () => {
  assert.equal(
    normalizeArchiveSearchInput(new URLSearchParams({ sort: "random" })).ok,
    false,
  );
  assert.equal(normalizeArchiveSearchInput(null).ok, false);
});

test("splits database snippet markers into safe text segments", () => {
  assert.deepEqual(
    splitArchiveSearchSnippet("Notice \uE000Excise Act\uE001 applies."),
    [
      { text: "Notice ", matched: false },
      { text: "Excise Act", matched: true },
      { text: " applies.", matched: false },
    ],
  );
});

test("keeps an unmarked or malformed snippet as ordinary text", () => {
  assert.deepEqual(splitArchiveSearchSnippet("Plain text"), [
    { text: "Plain text", matched: false },
  ]);
  assert.deepEqual(splitArchiveSearchSnippet("text \uE000open"), [
    { text: "text \uE000open", matched: false },
  ]);
});


import { safeArchiveEvidenceUrl } from "../src/lib/archive-search.js";

test("allows only credential-free HTTPS evidence links", () => {
  assert.equal(
    safeArchiveEvidenceUrl("https://example.org/evidence?id=12"),
    "https://example.org/evidence?id=12",
  );
  assert.equal(safeArchiveEvidenceUrl("http://example.org/evidence"), null);
  assert.equal(safeArchiveEvidenceUrl("javascript:alert(1)"), null);
  assert.equal(safeArchiveEvidenceUrl("data:text/html,hello"), null);
  assert.equal(
    safeArchiveEvidenceUrl("https://user:pass@example.org/evidence"),
    null,
  );
  assert.equal(safeArchiveEvidenceUrl("not a URL"), null);
  assert.equal(safeArchiveEvidenceUrl("x".repeat(4097)), null);
});
