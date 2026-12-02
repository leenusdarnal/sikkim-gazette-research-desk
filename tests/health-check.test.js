// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { evaluateDatabaseReadiness } from "../src/lib/server/readiness.js";

test("returns ready only when the database probe succeeds", async () => {
  const result = await evaluateDatabaseReadiness(async () => "connected");
  assert.deepEqual(result, { status: "ok", httpStatus: 200 });
});

test("returns a generic unavailable state when the database probe fails", async () => {
  const result = await evaluateDatabaseReadiness(async () => {
    throw new Error("secret connection URL must not be exposed");
  });
  assert.deepEqual(result, { status: "unavailable", httpStatus: 503 });
  assert.equal(JSON.stringify(result).includes("secret"), false);
});

test("does not cache a readiness decision between requests", async () => {
  let attempts = 0;
  await evaluateDatabaseReadiness(async () => {
    attempts += 1;
  });
  await evaluateDatabaseReadiness(async () => {
    attempts += 1;
  });
  assert.equal(attempts, 2);
});
