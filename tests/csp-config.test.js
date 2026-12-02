// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import config from "../svelte.config.js";

test("CSP uses hashes for inline SvelteKit scripts", () => {
  assert.equal(config.kit.csp.mode, "hash");
});

test("CSP restricts executable content and frames", () => {
  const directives = config.kit.csp.directives;
  assert.deepEqual(directives["default-src"], ["self"]);
  assert.deepEqual(directives["object-src"], ["none"]);
  assert.deepEqual(directives["frame-ancestors"], ["none"]);
  assert.ok(directives["script-src"].includes("self"));
  assert.ok(!directives["script-src"].includes("unsafe-inline"));
  assert.ok(!directives["script-src"].includes("unsafe-eval"));
});

test("CSP permits only the reviewed PDF and OCR worker origins", () => {
  const directives = config.kit.csp.directives;
  assert.deepEqual(directives["worker-src"], [
    "self",
    "blob:",
    "https://cdn.jsdelivr.net",
  ]);
  assert.ok(directives["connect-src"].includes("https://tessdata.projectnaptha.com"));
  assert.ok(directives["script-src"].includes("https://cdn.jsdelivr.net"));
});
