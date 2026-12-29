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

test("includes the current PDF page and official source URL as plain citation text", () => {
  const citation = buildGazetteCitation(record, 7);

  assert.equal(
    citation,
    "Sikkim Government Gazette No. 384, 27 Nov 2026, Home Department, p. 7. " +
      "Original PDF: https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
  );
  assert.ok(citation.endsWith(record.pdfUrl));
});

test("omits a page reference when no page is supplied but retains source provenance", () => {
  const citation = buildGazetteCitation(record);

  assert.equal(citation.includes(", p. "), false);
  assert.ok(citation.endsWith("Original PDF: " + record.pdfUrl));
});

test("does not include invalid page references", () => {
  assert.equal(buildGazetteCitation(record, 0).includes(", p. "), false);
  assert.equal(buildGazetteCitation(record, -1).includes(", p. "), false);
  assert.equal(buildGazetteCitation(record, 1.5).includes(", p. "), false);
});

test("uses clear placeholders for missing portal fields and retains the PDF URL", () => {
  const citation = buildGazetteCitation({ pdfUrl: record.pdfUrl }, 2);

  assert.equal(
    citation,
    "Sikkim Government Gazette No. —, date not listed, department not listed, p. 2. " +
      "Original PDF: https://sikkim.gov.in/uploads/Gazette/384_20261127.pdf",
  );
});

test("includes the Gazette title when it is available", () => {
  const citation = buildGazetteCitation(
    { ...record, title: "Appointment of Officers" },
    3,
  );

  assert.ok(
    citation.startsWith(
      "Appointment of Officers. Sikkim Government Gazette No. 384",
    ),
  );
  assert.ok(citation.includes(", p. 3."));
  assert.ok(citation.endsWith(record.pdfUrl));
});
