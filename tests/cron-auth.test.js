// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { isAuthorizedCronRequest } from "../src/lib/cron-auth.js";

const secret = "gazette-desk-cron-secret-for-tests-123456789";

test("accepts only the exact configured Bearer secret", () => {
  assert.equal(isAuthorizedCronRequest(`Bearer ${secret}`, secret), true);
  assert.equal(isAuthorizedCronRequest(`bearer ${secret}`, secret), false);
  assert.equal(isAuthorizedCronRequest(secret, secret), false);
  assert.equal(isAuthorizedCronRequest(`Bearer ${secret}x`, secret), false);
  assert.equal(isAuthorizedCronRequest("Bearer other-secret", secret), false);
});

test("fails closed when the configured secret is missing or too short", () => {
  assert.equal(isAuthorizedCronRequest(`Bearer ${secret}`, undefined), false);
  assert.equal(isAuthorizedCronRequest(`Bearer ${secret}`, ""), false);
  assert.equal(isAuthorizedCronRequest("Bearer short", "short"), false);
  assert.equal(isAuthorizedCronRequest(null, secret), false);
  assert.equal(
    isAuthorizedCronRequest(`Bearer ${secret}`, "x".repeat(513)),
    false,
  );
});

test("rejects malformed and blank authorization values", () => {
  for (const value of [null, "", "Bearer", "Basic token", "Bearer "]) {
    assert.equal(isAuthorizedCronRequest(value, secret), false);
  }
});
