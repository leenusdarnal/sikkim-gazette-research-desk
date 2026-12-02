import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema.js";
import { requireDatabaseUrl } from "./config.js";

declare const process: { env: { DATABASE_URL?: string } };

function createDatabase() {
  const client = neon(requireDatabaseUrl(process.env.DATABASE_URL));
  return drizzle({ client, schema });
}

let cachedDatabase: ReturnType<typeof createDatabase> | undefined;

/**
 * Return a lazily initialized Drizzle connection for server-only code.
 * No network request is made until a query is executed.
 */
export function getDatabase() {
  cachedDatabase ??= createDatabase();
  return cachedDatabase;
}
