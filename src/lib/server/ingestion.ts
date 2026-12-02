import { ingestGazettePage } from "#lib/archive-ingestion.js";
import { persistGazetteRecord } from "./db/gazette-repository.js";

/**
 * Persist one official portal page into the archive.
 * This server-only entry point is ready for a future authenticated backfill
 * or scheduled sync route; it is not exposed as a public endpoint.
 */
export function ingestPortalGazettePage(
  records: unknown[],
  page: number,
  hasNextPage: boolean,
) {
  return ingestGazettePage(records, {
    page,
    hasNextPage,
    persistRecord: persistGazetteRecord,
  });
}
