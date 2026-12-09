import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyIngestionRun,
  INGESTION_LEASE_TIMEOUT_MS,
  QUEUED_INGESTION_OVERDUE_MS,
} from "../src/lib/ingestion-run-state.js";

const now = new Date("2026-12-09T12:00:00.000Z");

test("queued continuation is not mistaken for a running lease", () => {
  const result = classifyIngestionRun(
    {
      status: "queued",
      startedAt: null,
      lastAttemptAt: new Date(now.getTime() - 5 * 60 * 60 * 1000),
    },
    now,
  );
  assert.equal(result.state, "queued-continuation");
});

test("queued run becomes overdue only after the continuation window", () => {
  const result = classifyIngestionRun(
    {
      status: "queued",
      startedAt: null,
      lastAttemptAt: new Date(
        now.getTime() - QUEUED_INGESTION_OVERDUE_MS,
      ),
    },
    now,
  );
  assert.equal(result.state, "overdue-queued");
});

test("running lease is active below ten minutes and stale at the threshold", () => {
  assert.equal(
    classifyIngestionRun(
      {
        status: "running",
        startedAt: new Date(
          now.getTime() - INGESTION_LEASE_TIMEOUT_MS + 1,
        ),
      },
      now,
    ).state,
    "active-running",
  );
  assert.equal(
    classifyIngestionRun(
      {
        status: "running",
        startedAt: new Date(
          now.getTime() - INGESTION_LEASE_TIMEOUT_MS,
        ),
      },
      now,
    ).state,
    "stale-running",
  );
});

test("terminal states remain terminal classifications", () => {
  assert.equal(
    classifyIngestionRun({ status: "completed" }, now).state,
    "completed",
  );
});
