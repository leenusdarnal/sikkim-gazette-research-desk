import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { neon } from "@neondatabase/serverless";

const databaseUrl = process.env.NEON_TEST_DATABASE_URL;
const sql = databaseUrl ? neon(databaseUrl) : null;
const integrationOptions = {
  skip: !databaseUrl
    ? "Set NEON_TEST_DATABASE_URL to an isolated Neon test branch."
    : false,
};

async function createRun(status = "queued", startedAt = null) {
  const id = randomUUID();
  await sql`
    INSERT INTO ingestion_runs (id, trigger_type, status, started_at, cursor_page)
    VALUES (${id}, 'cron', ${status}, ${startedAt}, 1)
  `;
  return id;
}

async function removeRun(id) {
  if (id) {
    await sql`DELETE FROM ingestion_runs WHERE id = ${id}`;
  }
}

test(
  "concurrent workers can claim a queued run only once",
  integrationOptions,
  async () => {
  let runId;
        try {
          runId = await createRun();
          const claim = () =>
            sql`
              UPDATE ingestion_runs
              SET status = 'running', started_at = now()
              WHERE id = ${runId} AND status = 'queued'
              RETURNING id, started_at
            `;

          const results = await Promise.all([claim(), claim()]);
          assert.equal(results.reduce((count, rows) => count + rows.length, 0), 1);

          const [stored] = await sql`
            SELECT status, started_at FROM ingestion_runs WHERE id = ${runId}
          `;
          assert.equal(stored.status, "running");
          assert.ok(stored.started_at);
        } finally {
          await removeRun(runId);
        }
    });

    test(
      "a delayed stale reclaimer cannot clear a newer lease",
      integrationOptions,
      async () => {
      let runId;
      try {
        const oldLease = new Date(Date.now() - 20 * 60 * 1000);
        const newLease = new Date();
        runId = await createRun("running", oldLease);

        await sql`
          UPDATE ingestion_runs
          SET started_at = ${newLease}
          WHERE id = ${runId} AND status = 'running'
        `;

        const reclaimed = await sql`
          UPDATE ingestion_runs
          SET status = 'queued', started_at = NULL
          WHERE id = ${runId}
            AND status = 'running'
            AND started_at = ${oldLease}
          RETURNING id
        `;
        assert.equal(reclaimed.length, 0);

        const [stored] = await sql`
          SELECT status, started_at FROM ingestion_runs WHERE id = ${runId}
        `;
        assert.equal(stored.status, "running");
        assert.equal(new Date(stored.started_at).getTime(), newLease.getTime());
      } finally {
        await removeRun(runId);
      }
    });

    test(
      "a partial ledger failure leaves the cursor unchanged and retry is idempotent",
      integrationOptions,
      async () => {
      let runId;
      try {
        const lease = new Date();
        runId = await createRun("running", lease);

        await sql`
          INSERT INTO ingestion_run_records (run_id, identity_key, status, attempts)
          VALUES (${runId}, 'fixture:one', 'inserted', 1)
        `;

        await assert.rejects(
          sql`
            INSERT INTO ingestion_run_records (run_id, identity_key, status, attempts)
            VALUES (${runId}, 'fixture:two', 'not-a-valid-status', 1)
          `,
        );

        const [beforeRetry] = await sql`
          SELECT cursor_page FROM ingestion_runs WHERE id = ${runId}
        `;
        assert.equal(beforeRetry.cursor_page, 1);

        await sql`
          INSERT INTO ingestion_run_records (run_id, identity_key, status, attempts)
          VALUES
            (${runId}, 'fixture:one', 'inserted', 1),
            (${runId}, 'fixture:two', 'updated', 1)
          ON CONFLICT (run_id, identity_key) DO UPDATE
          SET status = EXCLUDED.status,
              attempts = ingestion_run_records.attempts + 1,
              processed_at = now()
        `;

        const [progress] = await sql`
          SELECT
            count(*)::int AS records_seen,
            count(*) FILTER (WHERE status = 'inserted')::int AS records_inserted,
            count(*) FILTER (WHERE status = 'updated')::int AS records_updated,
            count(*) FILTER (WHERE status = 'failed')::int AS records_failed
          FROM ingestion_run_records
          WHERE run_id = ${runId}
        `;

        const [updated] = await sql`
          UPDATE ingestion_runs
          SET cursor_page = 2,
              records_seen = ${progress.records_seen},
              records_inserted = ${progress.records_inserted},
              records_updated = ${progress.records_updated},
              records_failed = ${progress.records_failed}
          WHERE id = ${runId}
            AND status = 'running'
            AND started_at = ${lease}
          RETURNING cursor_page, records_seen, records_inserted, records_updated
        `;

        assert.equal(updated.cursor_page, 2);
        assert.equal(updated.records_seen, 2);
        assert.equal(updated.records_inserted, 1);
        assert.equal(updated.records_updated, 1);

        const [ledger] = await sql`
          SELECT count(*)::int AS rows, max(attempts)::int AS max_attempts
          FROM ingestion_run_records
          WHERE run_id = ${runId}
        `;
        assert.equal(ledger.rows, 2);
        assert.equal(ledger.max_attempts, 2);
      } finally {
        await removeRun(runId);
      }
  });

  test(
    "replaying a completed page does not inflate unique ledger counters",
    integrationOptions,
    async () => {
    let runId;
    try {
      const lease = new Date();
      runId = await createRun("running", lease);

      const persistPage = () => sql`
        INSERT INTO ingestion_run_records (run_id, identity_key, status, attempts)
        VALUES
          (${runId}, 'fixture:alpha', 'inserted', 1),
          (${runId}, 'fixture:beta', 'updated', 1)
        ON CONFLICT (run_id, identity_key) DO UPDATE
        SET status = EXCLUDED.status,
            attempts = ingestion_run_records.attempts + 1,
            processed_at = now()
      `;

      await persistPage();
      await persistPage();

      const [counts] = await sql`
        SELECT
          count(*)::int AS records_seen,
          count(*) FILTER (WHERE status = 'inserted')::int AS records_inserted,
          count(*) FILTER (WHERE status = 'updated')::int AS records_updated
        FROM ingestion_run_records
        WHERE run_id = ${runId}
      `;
      assert.equal(counts.records_seen, 2);
      assert.equal(counts.records_inserted, 1);
      assert.equal(counts.records_updated, 1);

      const [attempts] = await sql`
        SELECT min(attempts)::int AS min_attempts,
               max(attempts)::int AS max_attempts
        FROM ingestion_run_records
        WHERE run_id = ${runId}
      `;
      assert.equal(attempts.min_attempts, 2);
      assert.equal(attempts.max_attempts, 2);
    } finally {
      await removeRun(runId);
    }
});

test(
  "retry release cannot reopen a completed run",
  integrationOptions,
  async () => {
  let runId;
  try {
    const lease = new Date();
    runId = await createRun("running", lease);
    await sql`
      UPDATE ingestion_runs
      SET status = 'completed', finished_at = now()
      WHERE id = ${runId} AND status = 'running' AND started_at = ${lease}
    `;

    const released = await sql`
      UPDATE ingestion_runs
      SET status = 'queued', started_at = NULL, finished_at = NULL
      WHERE id = ${runId}
        AND status = 'running'
        AND started_at = ${lease}
      RETURNING id
    `;
    assert.equal(released.length, 0);

    const [stored] = await sql`
      SELECT status FROM ingestion_runs WHERE id = ${runId}
    `;
    assert.equal(stored.status, "completed");
  } finally {
    await removeRun(runId);
  }
});
