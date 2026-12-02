import { and, desc, eq, inArray, sql } from "drizzle-orm";

import { getDatabase } from "./index.js";
import { ingestionRunRecords, ingestionRuns } from "./schema.js";

const STALE_RUN_AFTER_MS = 10 * 60 * 1000;

/**
 * Return or atomically claim the single active Gazette ingestion run.
 * A crashed run can be reclaimed after its short execution lease expires.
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
    const started = run.startedAt?.getTime() ?? 0;
    if (now.getTime() - started < STALE_RUN_AFTER_MS) {
      return { run, claimed: false };
    }

    await database
      .update(ingestionRuns)
      .set({ status: "queued", startedAt: null })
      .where(
        and(
          eq(ingestionRuns.id, run.id),
          eq(ingestionRuns.status, "running"),
        ),
      );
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

      [run] = await database
        .select()
        .from(ingestionRuns)
        .where(inArray(ingestionRuns.status, ["queued", "running"]))
        .orderBy(desc(ingestionRuns.createdAt))
        .limit(1);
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

  const [claimed] = await database
    .update(ingestionRuns)
    .set({
      status: "running",
      startedAt: now,
      errorSummary: null,
    })
    .where(
      and(
        eq(ingestionRuns.id, run.id),
        eq(ingestionRuns.status, "queued"),
      ),
    )
    .returning();

  return { run: claimed ?? run, claimed: Boolean(claimed) };
}

/**
 * Persist row outcomes idempotently, recalculate run counters from the
 * per-run ledger, and move the cursor only after every row was attempted.
 */
export async function recordCronIngestionPage(
  runId: string,
  pageResult: Awaited<ReturnType<typeof import("#lib/archive-ingestion.js").ingestGazettePage>>,
) {
  const database = getDatabase();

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

  const hasNextPage = pageResult.nextPage !== null;
  const recordsFailed = Number(counts?.recordsFailed ?? 0);
  const status = hasNextPage
    ? "queued"
    : recordsFailed > 0
      ? "partial"
      : "completed";

  const [updated] = await database
    .update(ingestionRuns)
    .set({
      status,
      cursorPage: pageResult.nextPage ?? pageResult.page,
      recordsSeen: Number(counts?.recordsSeen ?? 0),
      recordsInserted: Number(counts?.recordsInserted ?? 0),
      recordsUpdated: Number(counts?.recordsUpdated ?? 0),
      recordsFailed,
      errorSummary:
        recordsFailed > 0
          ? `${recordsFailed} Gazette row(s) failed validation or persistence.`
          : null,
      finishedAt: hasNextPage ? null : new Date(),
    })
    .where(eq(ingestionRuns.id, runId))
    .returning();

  if (!updated) {
    throw new Error("Gazette ingestion progress could not be recorded.");
  }

  return updated;
}

/**
 * Release a failed invocation back to the queue without advancing its cursor.
 * The next scheduled attempt will retry the same portal page.
 */
export async function queueCronIngestionRetry(runId: string, reason: string) {
  const [updated] = await getDatabase()
    .update(ingestionRuns)
    .set({
      status: "queued",
      startedAt: null,
      finishedAt: null,
      errorSummary: String(reason || "Ingestion attempt failed.").slice(0, 500),
    })
    .where(eq(ingestionRuns.id, runId))
    .returning({ id: ingestionRuns.id });

  return Boolean(updated);
}
