import assert from "node:assert/strict";
import test from "node:test";

import { safePdfUrl } from "../src/lib/gazette-parser.js";
import { validateGazetteQuery } from "../src/lib/gazette-query.js";

test("accepts historic official Gazette PDF filenames", () => {
  const urls = [
    "https://sikkim.gov.in/uploads/Gazette/1978_MINISTERS,_SPEAKER.pdf",
    "https://sikkim.gov.in/uploads/Gazette/1977_CULTIVATORS_(TEMPORARY)_ACT.pdf",
    "https://sikkim.gov.in/uploads/Gazette/The%20Civil%20Courts%20Act%20(1978).pdf",
  ];

  for (const url of urls) {
    const parsed = new URL(url);
    assert.equal(safePdfUrl(url), parsed.origin + parsed.pathname);
  }
});

test("allows the trusted ingestion worker to address historical pages", () => {
  const params = new URLSearchParams({ PageNo: "1201" });

  assert.equal(validateGazetteQuery(params, ["0"], ["0"]).ok, false);
  assert.deepEqual(validateGazetteQuery(params, ["0"], ["0"], 2000), {
    ok: true,
    deptId: "0",
    classificationId: "0",
    searchTerm: "",
    date: "",
    page: 1201,
  });
});
