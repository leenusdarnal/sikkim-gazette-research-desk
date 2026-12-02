// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  hasCspDirectiveValue,
  isValidInitialByteRange,
} from "../scripts/smoke-assertions.mjs";

test("accepts a valid partial range", () => {
  assert.equal(isValidInitialByteRange("bytes 0-15/16", 16), true);
  assert.equal(isValidInitialByteRange("bytes 0-1023/8192", 1024), true);
});

test("rejects malformed ranges", () => {
  for (const range of [null, "", "bytes */8192", "bytes 1-16/32"]) {
    assert.equal(isValidInitialByteRange(range, 16), false);
  }
});

test("rejects mismatched body lengths", () => {
  assert.equal(isValidInitialByteRange("bytes 0-15/128", 15), false);
  assert.equal(isValidInitialByteRange("bytes 0-15/128", 17), false);
});

test("matches exact CSP source tokens", () => {
  const policy =
    "default-src 'self'; object-src 'none'; script-src 'self'";
  assert.equal(hasCspDirectiveValue(policy, "default-src", "'self'"), true);
  assert.equal(hasCspDirectiveValue(policy, "object-src", "'none'"), true);
  assert.equal(hasCspDirectiveValue(policy, "script-src", "'self'"), true);
  assert.equal(hasCspDirectiveValue(policy, "img-src", "'self'"), false);
});
