// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { normalizeArchiveRecord } from "../src/lib/archive-record.js";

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

test(
  "normalizes portal metadata and converts dates to ISO without losing display date",
  () => {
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
  },
);

test(
  "uses a deterministic listing identity and keeps shared PDF listings distinct",
  () => {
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
  },
);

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

test(
  "rejects non-text and oversized metadata instead of silently truncating",
  () => {
    assert.throws(
      () => normalizeArchiveRecord({ ...baseRecord, title: 42 }),
      /title must be text/,
    );
    assert.throws(
      () =>
        normalizeArchiveRecord({ ...baseRecord, department: "D".repeat(301) }),
      /department exceeds/,
    );
  },
);

test(
  "allows missing optional date and metadata while retaining required source identity",
  () => {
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
  },
);
