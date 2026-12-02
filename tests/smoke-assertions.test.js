// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import {
  hasCspDirectiveValue,
  isValidInitialByteRange,
} from "../scripts/smoke-assertions.mjs";

test("accepts a correctly sized initial partial-content response", () => {
  assert.equal(isValidInitialByteRange("bytes 0-1023/8192", 1024), true);
  assert.equal(isValidInitialByteRange("bytes 0-15/16", 16), true);
});

test("rejects malformed or incomplete Content-Range values", () => {
  for (const value of [
    null,
    "",
    "bytes */8192",
    "bytes 1-1024/8192",
    "bytes 0-1024/8192",
    "bytes 0-15/15",
    "items 0-15/16",
  ]) {
    assert.equal(isValidInitialByteRange(value, 16), false, String(value));
  }
});

test(
  "rejects a response body whose length does not match Content-Range",
  () => {
    assert.equal(isValidInitialByteRange("bytes 0-15/128", 15), false);
    assert.equal(isValidInitialByteRange("bytes 0-15/128", 17), false);
    assert.equal(isValidInitialByteRange("bytes 0-15/128", 0), false);
  },
);

test("matches exact CSP directive source tokens", () => {
  const policy = [
    "default-src 'self'",
    "object-src 'none'",
    "script-src 'self' https://cdn.example",
  ].join("; ");

  assert.equal(
    hasCspDirectiveValue(policy, "default-src", "'self'"),
    true,
  );
  assert.equal(
    hasCspDirectiveValue(policy, "object-src", "'none'"),
    true,
  );
  assert.equal(
    hasCspDirectiveValue(policy, "script-src", "https://cdn.example"),
    true,
  );
  assert.equal(
    hasCspDirectiveValue(policy, "script-src", "https://cdn"),
    false,
  );
  assert.equal(hasCspDirectiveValue(policy, "img-src", "'self'"), false);
});
