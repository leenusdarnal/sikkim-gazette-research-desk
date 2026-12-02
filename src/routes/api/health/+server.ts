import { json } from "@sveltejs/kit";
import { sql } from "drizzle-orm";
import type { RequestHandler } from "./$types";

import { evaluateDatabaseReadiness } from "#lib/server/readiness.js";
import { getDatabase } from "#lib/server/db/index.js";

const HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export const GET: RequestHandler = async () => {
  const result = await evaluateDatabaseReadiness(async () => {
    await getDatabase().execute(sql`select 1`);
  });

  return json(
    { status: result.status },
    { status: result.httpStatus, headers: HEADERS },
  );
};
