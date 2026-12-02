// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  sanitizeSavedGazetteRecord,
  sanitizeSavedGazetteRecords,
} from "../src/lib/gazette-bookmarks.js";

const officialPdf =
  "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf";
const officialSource =
  "https://www.sikkim.gov.in/mygovernment/gazettes";

const validRecord = {
  title: "Gazette No. 384",
  gazetteNumber: "384",
  date: "27 Nov 2026",
  department: "Home Department",
  classification: "State Acts/Ordinance",
  pdfUrl: officialPdf,
  sourceUrl: officialSource,
};

test("accepts an official Gazette bookmark and fixes its source listing URL", () => {
  const result = sanitizeSavedGazetteRecord({
    ...validRecord,
    sourceUrl: "https://attacker.example/fake-listing",
  });

  assert.deepEqual(result, { ...validRecord, sourceUrl: officialSource });
});

test("rejects unsafe, non-HTTPS and lookalike PDF hosts", () => {
  for (const pdfUrl of [
    "javascript:alert(1)",
    "http://sikkim.gov.in/uploads/Gazette/file.pdf",
    "https://sikkim.gov.in.evil.example/uploads/Gazette/file.pdf",
    "https://evil.example/uploads/Gazette/file.pdf",
    "https://user@sikkim.gov.in/uploads/Gazette/file.pdf",
    "https://sikkim.gov.in/uploads/Gazette/../../secret.pdf",
    "https://sikkim.gov.in/uploads/Gazette/%2e%2e/secret.pdf",
    "https://sikkim.gov.in/uploads/Other/file.pdf",
  ]) {
    assert.equal(
      sanitizeSavedGazetteRecord({ ...validRecord, pdfUrl }),
      null,
      pdfUrl,
    );
  }
});

test("canonicalizes query and fragment data out of an official PDF URL", () => {
  const result = sanitizeSavedGazetteRecord({
    ...validRecord,
    pdfUrl: officialPdf + "?redirect=https://attacker.example#untrusted",
  });

  assert.equal(result.pdfUrl, officialPdf);
});

test("rejects malformed bookmark records and missing titles", () => {
  for (const value of [
    null,
    undefined,
    [],
    "record",
    3,
    { ...validRecord, title: "   " },
    { ...validRecord, pdfUrl: "" },
  ]) {
    assert.equal(sanitizeSavedGazetteRecord(value), null);
  }
});

test("bounds locally stored metadata text", () => {
  const result = sanitizeSavedGazetteRecord({
    ...validRecord,
    title: "x".repeat(900),
    department: "d".repeat(300),
  });

  assert.equal(result.title.length, 500);
  assert.equal(result.department.length, 180);
});

test("filters unsafe bookmarks, deduplicates identities and caps the list", () => {
  const records = sanitizeSavedGazetteRecords(
    [
      validRecord,
      { ...validRecord, pdfUrl: "https://evil.example/file.pdf" },
      { ...validRecord, sourceUrl: "https://attacker.example/" },
      ...Array.from({ length: 205 }, (_, index) => ({
        ...validRecord,
        gazetteNumber: String(500 + index),
        title: "Gazette " + index,
        pdfUrl: "https://sikkim.gov.in/uploads/Gazette/" + index + ".pdf",
      })),
    ],
    202,
  );

  assert.equal(records.length, 200);
  assert.equal(records[0].title, validRecord.title);
  assert.ok(
    records.every((record) => record.sourceUrl === officialSource),
  );
});

test("returns an empty list for malformed storage payloads or limits", () => {
  assert.deepEqual(sanitizeSavedGazetteRecords(null), []);
  assert.deepEqual(sanitizeSavedGazetteRecords({}, 10), []);
  assert.deepEqual(sanitizeSavedGazetteRecords([validRecord], 0), []);
  assert.deepEqual(sanitizeSavedGazetteRecords([validRecord], Infinity), []);
});
