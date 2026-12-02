/**
 * Convert a database readiness probe into a minimal, non-sensitive status.
 * Database errors are deliberately hidden from public callers.
 *
 * @param {() => Promise<unknown>} checkDatabase
 * @returns {Promise<{ status: "ok" | "unavailable"; httpStatus: 200 | 503 }>}
 */
export async function evaluateDatabaseReadiness(checkDatabase) {
  try {
    await checkDatabase();
    return { status: "ok", httpStatus: 200 };
  } catch {
    return { status: "unavailable", httpStatus: 503 };
  }
}
