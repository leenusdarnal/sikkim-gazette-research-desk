// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  averageOcrConfidence,
  findPdfTextMatches,
  getOcrCandidatePages,
  mergeOcrPageText,
} from "../src/lib/pdf-text-search.js";

test("finds case-insensitive snippets while preserving page references", () => {
  const matches = findPdfTextMatches(
    [
      { page: 1, text: "The Excise Department issued a notification." },
      { page: 4, text: "EXCISE rules were amended." },
    ],
    "  excise ",
  );

  assert.deepEqual(
    matches.map(({ page, excerpt }) => ({ page, excerpt })),
    [
      { page: 1, excerpt: "The Excise Department issued a notification." },
      { page: 4, excerpt: "EXCISE rules were amended." },
    ],
  );
});

test("limits repeated matches independently on each page", () => {
  const matches = findPdfTextMatches(
    [
      { page: 2, text: "law law law law" },
      { page: 5, text: "law law law" },
    ],
    "law",
    { maxMatchesPerPage: 2, contextBefore: 0, contextAfter: 0 },
  );

  assert.deepEqual(matches, [
    { page: 2, excerpt: "law" },
    { page: 2, excerpt: "law" },
    { page: 5, excerpt: "law" },
    { page: 5, excerpt: "law" },
  ]);
});

test("returns no matches for empty queries, zero limits or invalid pages", () => {
  assert.deepEqual(findPdfTextMatches([{ page: 1, text: "law" }], "  "), []);
  assert.deepEqual(
    findPdfTextMatches([{ page: 1, text: "law" }], "law", {
      maxMatchesPerPage: 0,
    }),
    [],
  );
  assert.deepEqual(
    findPdfTextMatches(
      [
        { page: 0, text: "law" },
        { page: 1.5, text: "law" },
        { page: 2, text: null },
      ],
      "law",
    ),
    [],
  );
});

test("normalizes whitespace and bounds excerpt context", () => {
  const matches = findPdfTextMatches(
    [{ page: 3, text: "before\n  relevant\tphrase after" }],
    "relevant",
    { contextBefore: 20, contextAfter: 30 },
  );

  assert.deepEqual(matches, [
    { page: 3, excerpt: "before relevant phrase after" },
  ]);
});

test("merges OCR text in page order without replacing longer extracted text", () => {
  const merged = mergeOcrPageText(
    [
      { page: 3, text: "Existing selectable text is longer." },
      { page: 1, text: "Short" },
    ],
    new Map([
      [1, "OCR text for page one is longer"],
      [2, " OCR-only page two "],
      [3, "OCR"],
      [4, "   "],
    ]),
  );

  assert.deepEqual(merged, [
    { page: 1, text: "OCR text for page one is longer" },
    { page: 2, text: "OCR-only page two" },
    { page: 3, text: "Existing selectable text is longer." },
  ]);
});

test("keeps the longest duplicate extracted text for each page", () => {
  const merged = mergeOcrPageText(
    [
      { page: 2, text: "A substantially longer selectable page text." },
      { page: 2, text: "Short duplicate" },
      { page: 1, text: "Short" },
      { page: 1, text: "Longer page one text" },
    ],
    new Map([[2, "OCR text"]]),
  );

  assert.deepEqual(merged, [
    { page: 1, text: "Longer page one text" },
    { page: 2, text: "A substantially longer selectable page text." },
  ]);
});

test("ignores malformed OCR entries and duplicate extracted page numbers", () => {
  const merged = mergeOcrPageText(
    [
      { page: 2, text: "first" },
      { page: 2, text: "second and longer" },
      { page: -1, text: "invalid" },
    ],
    new Map([
      [0, "invalid"],
      [3.5, "invalid"],
      [4, null],
      [5, "valid"],
    ]),
  );

  assert.deepEqual(merged, [
    { page: 2, text: "second and longer" },
    { page: 5, text: "valid" },
  ]);
});

test("averages only finite OCR confidence values from zero through one hundred", () => {
  assert.equal(averageOcrConfidence([80, 90, 100, NaN, Infinity, -1, 101]), 90);
  assert.equal(averageOcrConfidence([]), null);
  assert.equal(averageOcrConfidence([NaN, Infinity, -4, 120]), null);
});

test("selects sparse-text pages for bounded OCR", () => {
  const selectableText =
    "Selectable Gazette text with more than forty characters.";
  assert.deepEqual(
    getOcrCandidatePages(
      [
        { page: 1, text: selectableText },
        { page: 2, text: "   " },
        { page: 3, text: "Short text" },
        { page: 4, text: "This page is outside the OCR limit." },
        { page: 0, text: "" },
        { page: 5, text: null },
      ],
      3,
    ),
    [2, 3],
  );
});

test("configures OCR text threshold and validates limits", () => {
  const pages = [
    { page: 1, text: "12345" },
    { page: 2, text: "1234567890" },
  ];
  assert.deepEqual(getOcrCandidatePages(pages, 2, 6), [1]);
  assert.deepEqual(getOcrCandidatePages(pages, 0), []);
  assert.deepEqual(getOcrCandidatePages(pages, 2, -1), []);
  assert.deepEqual(getOcrCandidatePages(null, 2), []);
});


import { splitPdfMatchExcerpt } from "../src/lib/pdf-text-search.js";

test("splits PDF excerpts into safe, case-insensitive highlight segments", () => {
  assert.deepEqual(
    splitPdfMatchExcerpt("The EXCISE Act applies.", "excise"),
    [
      { text: "The ", matched: false },
      { text: "EXCISE", matched: true },
      { text: " Act applies.", matched: false },
    ],
  );
});

test("returns plain text for empty queries and supports repeated matches", () => {
  assert.deepEqual(splitPdfMatchExcerpt("Gazette gazette", ""), [
    { text: "Gazette gazette", matched: false },
  ]);
  assert.deepEqual(splitPdfMatchExcerpt("Gazette gazette", "gazette"), [
    { text: "Gazette", matched: true },
    { text: " ", matched: false },
    { text: "gazette", matched: true },
  ]);
});
