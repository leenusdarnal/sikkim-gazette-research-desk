import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";

import { getDatabase } from "./index.js";
import { ingestionRunRecords, ingestionRuns } from "./schema.js";
import { getIngestionPageProgress } from "#lib/ingestion-progress.js";
import { isIngestionLeaseStale } from "#lib/ingestion-lease.js";

const STALE_RUN_AFTER_MS = 10 * 60 * 1000;

/**
 * Return or atomically claim the single active Gazette ingestion run.
 * The original started_at value is the lease version: stale recovery must
 * compare it as well as status so a delayed reclaimer cannot reset a newer
 * invocation's running lease.
 */
export async function claimCronIngestionRun(now: Date = new Date()) {
  const database = getDatabase();
  let [run] = await database
    .select()
    .from(ingestionRuns)
    .where(
      and(
        eq(ingestionRuns.triggerType, "cron"),
        inArray(ingestionRuns.status, ["queued", "running"]),
      ),
    )
    .orderBy(desc(ingestionRuns.createdAt))
    .limit(1);

  if (run?.status === "running") {
    if (!isIngestionLeaseStale(run.startedAt, now, STALE_RUN_AFTER_MS)) {
      return { run, claimed: false };
    }

    const observedLeaseCondition = run.startedAt
      ? eq(ingestionRuns.startedAt, run.startedAt)
      : isNull(ingestionRuns.startedAt);

    await database
      .update(ingestionRuns)
      .set({ status: "queued", startedAt: null })
      .where(
        and(
          eq(ingestionRuns.id, run.id),
          eq(ingestionRuns.status, "running"),
          observedLeaseCondition,
        ),
      )
      .returning({ id: ingestionRuns.id });
  }

  if (!run) {
    try {
      [run] = await database
        .insert(ingestionRuns)
        .values({
          triggerType: "cron",
          status: "queued",
          cursorPage: 1,
        })
        .returning();
    } catch (cause) {
      if (
        !cause ||
        typeof cause !== "object" ||
        !("code" in cause) ||
        cause.code !== "23505"
      ) {
        throw cause;
      }

      // The active-run index covers every trigger type. Never adopt or claim
      // a manual/backfill/recovery run just because it caused the conflict.
      [run] = await database
        .select()
        .from(ingestionRuns)
        .where(
          and(
            eq(ingestionRuns.triggerType, "cron"),
            inArray(ingestionRuns.status, ["queued", "running"]),
          ),
        )
        .orderBy(desc(ingestionRuns.createdAt))
        .limit(1);

      if (!run) {
        throw new Error(
          "Another Gazette ingestion run is active under a different trigger type.",
        );
      }
    }
  } else {
    [run] = await database
      .select()
      .from(ingestionRuns)
      .where(eq(ingestionRuns.id, run.id))
      .limit(1);
  }

  if (!run) {
    throw new Error("An active Gazette ingestion run could not be created.");
  }

  // Compare-and-set claim: only one concurrent invocation can transition a
  // queued run to running. A loser receives the current run without ownership.
  const [claimed] = await database
    .update(ingestionRuns)
    .set({
      status: "running",
      startedAt: now,
      lastAttemptAt: now,
      finishedAt: null,
      errorSummary: null,
    })
    .where(
      and(eq(ingestionRuns.id, run.id), eq(ingestionRuns.status, "queued")),
    )
    .returning();

  return { run: claimed ?? run, claimed: Boolean(claimed) };
}

/**
 * Persist row outcomes idempotently, recalculate run counters from the
 * per-run ledger, and move the cursor only while this invocation still owns
 * the exact lease it claimed.
 */
export async function recordCronIngestionPage(
  runId: string,
  leaseStartedAt: Date,
  pageResult: Awaited<
    ReturnType<typeof import("#lib/archive-ingestion.js").ingestGazettePage>
  >,
  keepRunning = false,
) {
  const database = getDatabase();
  const leaseFilter = and(
    eq(ingestionRuns.id, runId),
    eq(ingestionRuns.status, "running"),
    eq(ingestionRuns.startedAt, leaseStartedAt),
  );
  const [activeLease] = await database
    .select({ id: ingestionRuns.id })
    .from(ingestionRuns)
    .where(leaseFilter)
    .limit(1);

  if (!activeLease) {
    throw new Error("The Gazette ingestion lease is no longer active.");
  }

  for (const result of pageResult.results) {
    const identityKey =
      result.identityKey ?? `invalid-row:${pageResult.page}:${result.index}`;
    const status =
      result.status === "failed"
        ? "failed"
        : result.operation === "inserted"
          ? "inserted"
          : "updated";

    await database
      .insert(ingestionRunRecords)
      .values({
        runId,
        identityKey,
        status,
        attempts: 1,
        errorMessage: result.reason?.slice(0, 500) ?? null,
        processedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [ingestionRunRecords.runId, ingestionRunRecords.identityKey],
        set: {
          status,
          attempts: sql`${ingestionRunRecords.attempts} + 1`,
          errorMessage: result.reason?.slice(0, 500) ?? null,
          processedAt: new Date(),
        },
      });
  }

  const [counts] = await database
    .select({
      recordsSeen: sql<number>`count(*)::int`,
      recordsInserted: sql<number>`count(*) FILTER (WHERE ${ingestionRunRecords.status} = 'inserted')::int`,
      recordsUpdated: sql<number>`count(*) FILTER (WHERE ${ingestionRunRecords.status} = 'updated')::int`,
      recordsFailed: sql<number>`count(*) FILTER (WHERE ${ingestionRunRecords.status} = 'failed')::int`,
    })
    .from(ingestionRunRecords)
    .where(eq(ingestionRunRecords.runId, runId));

  const recordsFailed = Number(counts?.recordsFailed ?? 0);
  const progress = getIngestionPageProgress(pageResult, {
    keepRunning,
    priorPermanentFailures: recordsFailed > 0,
  });

  const [updated] = await database
    .update(ingestionRuns)
    .set({
      status: progress.status,
      cursorPage: progress.cursorPage,
      recordsSeen: Number(counts?.recordsSeen ?? 0),
      recordsInserted: Number(counts?.recordsInserted ?? 0),
      recordsUpdated: Number(counts?.recordsUpdated ?? 0),
      recordsFailed,
      errorSummary:
        recordsFailed > 0
          ? `${recordsFailed} Gazette row(s) failed validation or persistence.`
          : null,
      startedAt: progress.status === "running" ? leaseStartedAt : null,
      finishedAt: progress.finished ? new Date() : null,
    })
    .where(leaseFilter)
    .returning();

  if (!updated) {
    throw new Error(
      "Gazette ingestion progress could not be recorded because its lease changed.",
    );
  }

  return updated;
}

/**
 * Release a failed invocation only if it still owns the running lease.
 * This prevents a late error handler from re-queuing a completed run or
 * resetting a newer invocation's lease.
 */
export async function queueCronIngestionRetry(
  runId: string,
  leaseStartedAt: Date,
  reason: string,
) {
  const [updated] = await getDatabase()
    .update(ingestionRuns)
    .set({
      status: "queued",
      startedAt: null,
      finishedAt: null,
      errorSummary: String(reason || "Ingestion attempt failed.").slice(0, 500),
    })
    .where(
      and(
        eq(ingestionRuns.id, runId),
        eq(ingestionRuns.status, "running"),
        eq(ingestionRuns.startedAt, leaseStartedAt),
      ),
    )
    .returning({ id: ingestionRuns.id });

  return Boolean(updated);
}
