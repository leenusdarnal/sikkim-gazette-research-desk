import { env } from "$env/dynamic/private";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema.js";

function createDatabase() {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "Gazette archive is not configured. Add DATABASE_URL to the server environment.",
    );
  }

  const client = neon(connectionString);
  return drizzle({ client, schema });
}

let cachedDatabase: ReturnType<typeof createDatabase> | undefined;

/**
 * Return a lazily initialized Drizzle connection for server-only code.
 * No network connection is opened until a query is executed.
 */
export function getDatabase() {
  cachedDatabase ??= createDatabase();
  return cachedDatabase;
}
