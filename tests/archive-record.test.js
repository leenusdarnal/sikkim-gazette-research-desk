// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { normalizeArchiveRecord } from "../src/lib/archive-record.js";
import { parseGazetteListing } from "../src/lib/gazette-parser.js";
import { readFile } from "node:fs/promises";

const page334 = await readFile(
  new URL("./fixtures/gazette-page-334.html", import.meta.url),
  "utf8",
);

const baseRecord = {
  gazetteNumber: "  0042 ",
  title: "  Notification   regarding Excise ",
  classification: "State Gazette",
  department: "Excise Department",
  date: "27 Nov 2026",
  pdfUrl:
    "https://www.sikkim.gov.in/uploads/Gazette/notification-42.pdf?download=1#page=1",
  sourceUrl: "https://attacker.example/forged-listing",
};

test("normalizes metadata and converts portal dates to ISO", () => {
  const normalized = normalizeArchiveRecord(baseRecord);
  assert.deepEqual(normalized, {
    identityKey: normalized.identityKey,
    gazetteNumber: "0042",
    title: "Notification regarding Excise",
    classification: "State Gazette",
    department: "Excise Department",
    listedDate: "2026-11-27",
    listedDateDisplay: "27 Nov 2026",
    sourceUrl: "https://www.sikkim.gov.in/mygovernment/gazettes",
    sourcePdfUrl:
      "https://www.sikkim.gov.in/uploads/Gazette/notification-42.pdf",
  });
});

test("uses a deterministic listing identity and keeps shared PDF listings distinct", () => {
  const first = normalizeArchiveRecord(baseRecord);
  const same = normalizeArchiveRecord({
    ...baseRecord,
    sourceUrl: "https://evil.test",
  });
  const second = normalizeArchiveRecord({
    ...baseRecord,
    gazetteNumber: "0043",
    title: "A separate Gazette listing",
  });

  assert.equal(first.identityKey, same.identityKey);
  assert.notEqual(first.identityKey, second.identityKey);
  assert.equal(first.sourcePdfUrl, second.sourcePdfUrl);
});

test("rejects non-object records, unsafe PDF links and malformed dates", () => {
  assert.throws(() => normalizeArchiveRecord(null), /must be an object/);
  assert.throws(
    () =>
      normalizeArchiveRecord({
        ...baseRecord,
        pdfUrl: "https://attacker.example/document.pdf",
      }),
    /official allowlist/,
  );
  assert.throws(
    () =>
      normalizeArchiveRecord({
        ...baseRecord,
        date: "31 Feb 2026",
      }),
    /valid calendar date/,
  );
});

test("rejects non-text and oversized metadata instead of silently truncating", () => {
  assert.throws(
    () => normalizeArchiveRecord({ ...baseRecord, title: 42 }),
    /title must be text/,
  );
  assert.throws(
    () =>
      normalizeArchiveRecord({ ...baseRecord, department: "D".repeat(301) }),
    /department exceeds/,
  );
});

test("allows missing optional metadata while retaining source identity", () => {
  const normalized = normalizeArchiveRecord({
    title: " Gazette notice ",
    pdfUrl: "https://www.sikkim.gov.in/uploads/Gazette/notice.pdf",
  });

  assert.equal(normalized.listedDate, null);
  assert.equal(normalized.listedDateDisplay, null);
  assert.equal(normalized.gazetteNumber, null);
  assert.equal(normalized.department, null);
  assert.equal(normalized.classification, null);
  assert.equal(
    normalized.sourceUrl,
    "https://www.sikkim.gov.in/mygovernment/gazettes",
  );
});


test("keeps same-number page 334 listings distinct by full source identity", () => {
  const rows = parseGazetteListing(page334).records.filter(
    (record) => record.gazetteNumber === "66",
  );
  const normalized = rows.map((record) => normalizeArchiveRecord(record));

  assert.equal(rows.length, 3);
  assert.equal(new Set(normalized.map((record) => record.identityKey)).size, 3);
  assert.equal(
    new Set(normalized.map((record) => record.sourcePdfUrl)).size,
    3,
  );
});
