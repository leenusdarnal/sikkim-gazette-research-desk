// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { buildGazetteCitation } from "../src/lib/gazette-citation.js";

const record = {
  gazetteNumber: "384",
  date: "27 Nov 2026",
  department: "Home Department",
  pdfUrl: "https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
};

test("includes the current PDF page in a page-specific citation", () => {
  const citation = buildGazetteCitation(record, 7);

  assert.equal(
    citation,
    "Sikkim Government Gazette No. 384, 27 Nov 2026, Home Department, p. 7. " +
      "Original PDF: https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
  );
});

test("omits a page reference when no page is supplied", () => {
  const citation = buildGazetteCitation(record);

  assert.equal(citation.includes(", p. "), false);
  assert.ok(citation.endsWith(record.pdfUrl));
});

test("does not include invalid page references", () => {
  assert.equal(buildGazetteCitation(record, 0).includes(", p. "), false);
  assert.equal(buildGazetteCitation(record, -1).includes(", p. "), false);
  assert.equal(buildGazetteCitation(record, 1.5).includes(", p. "), false);
});

test("uses clear placeholders for missing portal fields", () => {
  const citation = buildGazetteCitation({ pdfUrl: record.pdfUrl }, 2);

  assert.equal(
    citation,
    "Sikkim Government Gazette No. —, date not listed, department not listed, p. 2. " +
      "Original PDF: https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
  );
});
