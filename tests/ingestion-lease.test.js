import assert from "node:assert/strict";
import test from "node:test";

import { isIngestionLeaseStale } from "../src/lib/ingestion-lease.js";

const now = new Date("2026-12-03T12:00:00.000Z");
const staleAfterMs = 10 * 60 * 1000;

test("keeps a lease active before its expiry boundary", () => {
  assert.equal(
    isIngestionLeaseStale(
      new Date(now.getTime() - staleAfterMs + 1),
      now,
      staleAfterMs,
    ),
    false,
  );
});

test("reclaims a lease exactly at its expiry boundary", () => {
  assert.equal(
    isIngestionLeaseStale(
      new Date(now.getTime() - staleAfterMs),
      now,
      staleAfterMs,
    ),
    true,
  );
});

test("treats a running row without a claim timestamp as stale", () => {
  assert.equal(isIngestionLeaseStale(null, now, staleAfterMs), true);
});

test("does not treat a future claim timestamp as stale", () => {
  assert.equal(
    isIngestionLeaseStale(
      new Date(now.getTime() + staleAfterMs),
      now,
      staleAfterMs,
    ),
    false,
  );
});

test("rejects invalid lease timing configuration", () => {
  assert.throws(
    () => isIngestionLeaseStale(now, now, 0),
    /timing values are invalid/,
  );
});
