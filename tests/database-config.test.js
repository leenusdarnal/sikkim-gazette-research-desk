// @ts-nocheck
import assert from "node:assert/strict";
import test from "node:test";

import { requireDatabaseUrl } from "../src/lib/server/db/config.js";

test("accepts valid PostgreSQL URLs and preserves provider options", () => {
  const url =
    "postgresql://gazette:secret@ep-example.ap-southeast-1.aws.neon.tech/gazette?sslmode=require";
  assert.equal(requireDatabaseUrl(url), url);
});

test("rejects missing, malformed and non-PostgreSQL connection strings", () => {
  for (const value of [
    undefined,
    null,
    "",
    "  ",
    "not-a-url",
    "https://db.example.com/gazette",
  ]) {
    assert.throws(() => requireDatabaseUrl(value), /DATABASE_URL/);
  }
});

test("rejects URLs without a database name or username", () => {
  assert.throws(
    () => requireDatabaseUrl("postgresql://user:pass@db.example.com/"),
    /PostgreSQL database/,
  );
  assert.throws(
    () => requireDatabaseUrl("postgresql://db.example.com/gazette"),
    /PostgreSQL database/,
  );
});
