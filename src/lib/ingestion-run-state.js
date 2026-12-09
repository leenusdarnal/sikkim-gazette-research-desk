export const INGESTION_LEASE_TIMEOUT_MS = 10 * 60 * 1000;
export const QUEUED_INGESTION_OVERDUE_MS = 26 * 60 * 60 * 1000;

/**
 * @param {{ status: string; startedAt?: Date | string | null; lastAttemptAt?: Date | string | null; createdAt?: Date | string | null }} run
 * @param {Date} now
 */
export function classifyIngestionRun(run, now = new Date()) {
  if (!run || !(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new Error("Ingestion run classification inputs are invalid.");
  }
  /** @param {Date | string | null | undefined} value */
  const toTime = (value) => {
    if (value instanceof Date) return value.getTime();
    if (typeof value === "string") return Date.parse(value);
    return Number.NaN;
  };
  if (run.status === "queued") {
    const lastAttempt = toTime(
      run.lastAttemptAt ?? run.startedAt ?? run.createdAt,
    );
    const ageMs = Number.isFinite(lastAttempt)
      ? Math.max(0, now.getTime() - lastAttempt)
      : null;
    return {
      state:
        ageMs !== null && ageMs >= QUEUED_INGESTION_OVERDUE_MS
          ? "overdue-queued"
          : "queued-continuation",
      ageMs,
    };
  }
  if (run.status === "running") {
    const leaseStarted = toTime(run.startedAt);
    const ageMs = Number.isFinite(leaseStarted)
      ? Math.max(0, now.getTime() - leaseStarted)
      : null;
    const stale = ageMs === null || ageMs >= INGESTION_LEASE_TIMEOUT_MS;
    return { state: stale ? "stale-running" : "active-running", ageMs };
  }
  return { state: run.status, ageMs: null };
}
