// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { validateReportPayload } from "../src/lib/report-validation.js";

test("accepts valid reports and retains only allowlisted technical context", () => {
  const result = validateReportPayload({
    category: "pdf-rendering",
    description: "The PDF page stays blank after loading.",
    context: {
      path: "/gazette/abc?search=private",
      gazetteNumber: "384",
      pdfPage: 2,
      zoom: 1.15,
      viewportWidth: 393,
      viewportHeight: 873,
      searchTerm: "must not be retained",
      cookie: "must not be retained",
    },
  });

  assert.equal(result.ok, true);
  assert.equal(result.value.context.path, "/gazette/abc");
  assert.equal(result.value.context.pdfPage, 2);
  assert.equal(result.value.context.zoom, 1.15);
  assert.equal("searchTerm" in result.value.context, false);
  assert.equal("cookie" in result.value.context, false);
});

test("rejects unknown categories and descriptions outside the length limit", () => {
  assert.equal(
    validateReportPayload({
      category: "unknown",
      description: "A long enough description",
    }).ok,
    false,
  );
  assert.equal(
    validateReportPayload({ category: "other", description: "too short" }).ok,
    false,
  );
  assert.equal(
    validateReportPayload({
      category: "other",
      description: "x".repeat(4001),
    }).ok,
    false,
  );
});

test("rejects malformed payloads and quietly accepts honeypot submissions", () => {
  assert.equal(validateReportPayload(null).ok, false);

  const spam = validateReportPayload({
    category: "other",
    description: "Automated spam submission.",
    website: "https://spam.example",
  });

  assert.equal(spam.ok, true);
  assert.equal(spam.honeypot, true);
});

test("normalizes unsafe and oversized context values", () => {
  const result = validateReportPayload({
    category: "other",
    description: "Something on the page is not working.",
    context: {
      path: "//attacker.example/path",
      gazetteNumber: "x".repeat(100),
      pdfPage: 999999,
      zoom: 99,
    },
  });

  assert.equal(result.ok, true);
  assert.equal(result.value.context.path, "/");
  assert.equal(result.value.context.gazetteNumber.length, 40);
  assert.equal(result.value.context.pdfPage, 10000);
  assert.equal(result.value.context.zoom, 5);
});
