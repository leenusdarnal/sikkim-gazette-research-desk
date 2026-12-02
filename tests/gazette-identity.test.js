// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { getGazetteRecordKey } from "../src/lib/gazette-identity.js";

test("distinct Gazette listings sharing one PDF have separate bookmark keys", () => {
  const first = {
    gazetteNumber: "455",
    title: "Excise registration amendment 2001",
    date: "01 Dec 2023",
    department: "Excise Department",
    classification: "Statutory Rules & Regulations",
    pdfUrl: "https://sikkim.gov.in/uploads/Gazette/455_20240806.pdf",
    sourceUrl: "https://www.sikkim.gov.in/mygovernment/gazettes",
  };
  const second = {
    ...first,
    title: "Excise registration amendment 2023",
  };

  assert.notEqual(getGazetteRecordKey(first), getGazetteRecordKey(second));
});

test("bookmark identity ignores harmless whitespace and casing differences", () => {
  const first = {
    gazetteNumber: "455",
    title: "Excise Registration Rules",
    date: "01 Dec 2023",
    department: "Excise Department",
    classification: "Statutory Rules & Regulations",
    pdfUrl: "https://sikkim.gov.in/uploads/Gazette/455_20240806.pdf",
    sourceUrl: "https://www.sikkim.gov.in/mygovernment/gazettes",
  };
  const normalized = {
    ...first,
    title: "  EXCISE   REGISTRATION RULES ",
    department: "excise department",
  };

  assert.equal(getGazetteRecordKey(first), getGazetteRecordKey(normalized));
});

test("different source PDF URLs remain separate bookmark identities", () => {
  const first = {
    gazetteNumber: "468",
    title: "Excise notification",
    date: "06 Dec 2022",
    department: "Excise Department",
    classification: "State Acts/Ordinance",
    pdfUrl: "https://sikkim.gov.in/uploads/Gazette/468_20240723.pdf",
    sourceUrl: "https://www.sikkim.gov.in/mygovernment/gazettes",
  };
  const second = {
    ...first,
    pdfUrl: "https://sikkim.gov.in/uploads/Gazette/468_20240729.pdf",
  };

  assert.notEqual(getGazetteRecordKey(first), getGazetteRecordKey(second));
});
