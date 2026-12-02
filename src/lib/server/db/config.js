/**
 * Validate a database connection string without exposing its credentials.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function requireDatabaseUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("DATABASE_URL is not configured.");
  }

  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }

  if (
    !["postgres:", "postgresql:"].includes(parsed.protocol) ||
    !parsed.hostname ||
    !parsed.username ||
    !parsed.pathname ||
    parsed.pathname === "/"
  ) {
    throw new Error("DATABASE_URL must identify a PostgreSQL database.");
  }

  return value.trim();
}
