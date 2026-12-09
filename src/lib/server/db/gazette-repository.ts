import { and, desc, isNull, notInArray, sql } from "drizzle-orm";

import { getDatabase } from "./index.js";
import { gazetteRecordDocuments, gazetteRecords } from "./schema.js";
import type { normalizeArchiveRecord } from "#lib/archive-record.js";

type NormalizedArchiveRecord = ReturnType<typeof normalizeArchiveRecord>;

/**
 * Persist one validated listing with a single atomic PostgreSQL upsert.
 * Replaying the same listing identity updates its latest portal observation
 * instead of creating a duplicate row.
 */
export async function persistGazetteRecord(
  record: NormalizedArchiveRecord,
): Promise<{ id: string; identityKey: string; inserted: boolean }> {
  const now = new Date();

  const [saved] = await getDatabase()
    .insert(gazetteRecords)
    .values({
      ...record,
      lastSeenAt: now,
      lastVerifiedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: gazetteRecords.identityKey,
      set: {
        gazetteNumber: record.gazetteNumber,
        title: record.title,
        classification: record.classification,
        department: record.department,
        listedDate: record.listedDate,
        listedDateDisplay: record.listedDateDisplay,
        sourceUrl: record.sourceUrl,
        sourcePdfUrl: record.sourcePdfUrl,
        lastSeenAt: now,
        lastVerifiedAt: now,
        updatedAt: now,
      },
    })
    .returning({
      id: gazetteRecords.id,
      identityKey: gazetteRecords.identityKey,
      inserted: sql<boolean>`(xmax = 0)`,
    });

  if (!saved) {
    throw new Error("Gazette listing upsert returned no record.");
  }

  return saved;
}

/**
 * Return the next listing without a primary PDF link. Failed IDs are excluded
 * for the current invocation only and become eligible on the next run.
 */
export async function findNextGazetteRecordNeedingPdf(
  excludedRecordIds: string[] = [],
) {
  const conditions = [isNull(gazetteRecordDocuments.recordId)];
  if (excludedRecordIds.length > 0) {
    conditions.push(notInArray(gazetteRecords.id, excludedRecordIds));
  }

  const [record] = await getDatabase()
    .select({
      id: gazetteRecords.id,
      title: gazetteRecords.title,
      sourcePdfUrl: gazetteRecords.sourcePdfUrl,
    })
    .from(gazetteRecords)
    .leftJoin(
      gazetteRecordDocuments,
      sql`${gazetteRecordDocuments.recordId} = ${gazetteRecords.id}
        AND ${gazetteRecordDocuments.relationshipType} = 'primary_pdf'`,
    )
    .where(and(...conditions))
    .orderBy(desc(gazetteRecords.listedDate), desc(gazetteRecords.createdAt))
    .limit(1);

  return record ?? null;
}
