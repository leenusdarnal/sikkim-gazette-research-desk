import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { neon } from "@neondatabase/serverless";

const url = process.env.NEON_TEST_DATABASE_URL;
const db = url ? neon(url) : null;
const options = {
  skip: url ? false : "Requires an isolated Neon test branch.",
};

async function fixture(status = "queued", lease = null) {
  const id = randomUUID();
  await db`INSERT INTO ingestion_runs
    (id, trigger_type, status, started_at, cursor_page)
    VALUES (${id}, 'cron', ${status}, ${lease}, 1)`;
  return id;
}

async function cleanup(id) {
  if (id) await db`DELETE FROM ingestion_runs WHERE id = ${id}`;
}

test("concurrent claims have one winner", options, async () => {
  let id;
  try {
    id = await fixture();
    const claim = () =>
      db`UPDATE ingestion_runs SET status = 'running', started_at = now()
        WHERE id = ${id} AND status = 'queued' RETURNING id`;
    const results = await Promise.all([claim(), claim()]);
    assert.equal(results.flat().length, 1);
  } finally {
    await cleanup(id);
  }
});

test("stale recovery is fenced by the observed lease", options, async () => {
  let id;
  try {
    const oldLease = new Date(Date.now() - 20 * 60 * 1000);
    const currentLease = new Date();
    id = await fixture("running", oldLease);
    await db`UPDATE ingestion_runs SET started_at = ${currentLease}
      WHERE id = ${id} AND status = 'running'`;
    const reclaimed = await db`UPDATE ingestion_runs
      SET status = 'queued', started_at = NULL
      WHERE id = ${id} AND status = 'running'
        AND started_at = ${oldLease} RETURNING id`;
    assert.equal(reclaimed.length, 0);
  } finally {
    await cleanup(id);
  }
});

test(
  "partial ledger failure retries without advancing early",
  options,
  async () => {
    let id;
    try {
      const lease = new Date();
      id = await fixture("running", lease);
      await db`INSERT INTO ingestion_run_records
        (run_id, identity_key, status, attempts)
        VALUES (${id}, 'fixture:one', 'inserted', 1)`;
      await assert.rejects(db`INSERT INTO ingestion_run_records
        (run_id, identity_key, status, attempts)
        VALUES (${id}, 'fixture:two', 'invalid', 1)`);
      const [before] = await db`SELECT cursor_page FROM ingestion_runs
        WHERE id = ${id}`;
      assert.equal(before.cursor_page, 1);
  
      await db`INSERT INTO ingestion_run_records
        (run_id, identity_key, status, attempts)
        VALUES
          (${id}, 'fixture:one', 'inserted', 1),
          (${id}, 'fixture:two', 'updated', 1)
        ON CONFLICT (run_id, identity_key) DO UPDATE
        SET status = EXCLUDED.status,
            attempts = ingestion_run_records.attempts + 1`;
      const [counts] = await db`SELECT count(*)::int AS seen,
        count(*) FILTER (WHERE status = 'inserted')::int AS inserted,
        count(*) FILTER (WHERE status = 'updated')::int AS updated
        FROM ingestion_run_records WHERE run_id = ${id}`;
      const [progress] = await db`UPDATE ingestion_runs
        SET cursor_page = 2, records_seen = ${counts.seen},
            records_inserted = ${counts.inserted},
            records_updated = ${counts.updated}
        WHERE id = ${id} AND status = 'running'
          AND started_at = ${lease}
        RETURNING cursor_page`;
      assert.equal(progress.cursor_page, 2);
      assert.deepEqual(counts, { seen: 2, inserted: 1, updated: 1 });
    } finally {
      await cleanup(id);
    }
  },
);

test("replaying a page preserves unique ledger counts", options, async () => {
  let id;
  try {
    id = await fixture("running", new Date());
    const persist = () => db`INSERT INTO ingestion_run_records
      (run_id, identity_key, status, attempts)
      VALUES
        (${id}, 'fixture:a', 'inserted', 1),
        (${id}, 'fixture:b', 'updated', 1)
      ON CONFLICT (run_id, identity_key) DO UPDATE
      SET attempts = ingestion_run_records.attempts + 1`;
    await persist();
    await persist();
    const [result] = await db`SELECT count(*)::int AS seen
      FROM ingestion_run_records WHERE run_id = ${id}`;
    assert.equal(result.seen, 2);
  } finally {
    await cleanup(id);
  }
});

test("retry release cannot reopen a completed run", options, async () => {
  let id;
  try {
    const lease = new Date();
    id = await fixture("running", lease);
    await db`UPDATE ingestion_runs SET status = 'completed'
      WHERE id = ${id} AND status = 'running'`;
    const released = await db`UPDATE ingestion_runs
      SET status = 'queued', started_at = NULL
      WHERE id = ${id} AND status = 'running'
        AND started_at = ${lease} RETURNING id`;
    assert.equal(released.length, 0);
  } finally {
    await cleanup(id);
  }
});
