// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { csp } from "../src/lib/csp-config.js";

test("CSP uses hashes for inline SvelteKit scripts", () => {
  assert.equal(csp.mode, "hash");
});

test("CSP restricts executable content and frames", () => {
  const directives = csp.directives;
  assert.deepEqual(directives["default-src"], ["self"]);
  assert.deepEqual(directives["object-src"], ["none"]);
  assert.deepEqual(directives["frame-ancestors"], ["none"]);
  assert.ok(directives["script-src"].includes("self"));
  assert.ok(!directives["script-src"].includes("unsafe-inline"));
  assert.ok(!directives["script-src"].includes("unsafe-eval"));
});

test("CSP permits only same-origin runtime resources", () => {
  const directives = csp.directives;
  assert.deepEqual(directives["script-src"], ["self", "wasm-unsafe-eval"]);
  assert.deepEqual(directives["worker-src"], ["self", "blob:"]);
  assert.deepEqual(directives["connect-src"], ["self"]);
  for (const values of Object.values(directives)) {
    assert.equal(
      values.some((value) => /^https?:\/\//i.test(value)),
      false,
    );
  }
});
