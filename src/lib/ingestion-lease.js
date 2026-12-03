/**
 * Decide whether a persisted ingestion claim has exceeded its lease window.
 * A running row without a timestamp is considered stale and recoverable.
 *
 * @param {Date | null} startedAt
 * @param {Date} now
 * @param {number} staleAfterMs
 */
export function isIngestionLeaseStale(startedAt, now, staleAfterMs) {
  if (
    !(now instanceof Date) ||
    !Number.isFinite(now.getTime()) ||
    !Number.isFinite(staleAfterMs) ||
    staleAfterMs <= 0
  ) {
    throw new Error("Ingestion lease timing values are invalid.");
  }

  if (startedAt === null) {
    return true;
  }
  if (!(startedAt instanceof Date) || !Number.isFinite(startedAt.getTime())) {
    return true;
  }

  return now.getTime() - startedAt.getTime() >= staleAfterMs;
}
