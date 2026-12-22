import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const vercelConfig = JSON.parse(
  await readFile(new URL("../vercel.json", import.meta.url), "utf8"),
);

test("keeps Gazette Schedules bounded, offset and GET-only", () => {
  assert.deepEqual(vercelConfig.schedules["gazette-metadata-ingestion"], {
    schedule: "0 2,14 * * *",
    path: "/api/cron/ingest",
    requestMethod: "GET",
  });
  assert.deepEqual(vercelConfig.schedules["gazette-pdf-fingerprinting"], {
    schedule: "0 */6 * * *",
    path: "/api/cron/archive-documents",
    requestMethod: "GET",
  });
  assert.equal(vercelConfig.crons, undefined);
});
