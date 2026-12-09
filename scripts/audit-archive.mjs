#!/usr/bin/env node
// @ts-nocheck
import process from "node:process";
import { neon } from "@neondatabase/serverless";
import {
  formatArchiveAudit,
  summarizeArchiveAudit,
} from "./archive-audit-core.mjs";

function readExpectedCount(args) {
  const value = args.find((arg) => arg.startsWith("--expected-record-count="));
  if (!value) return undefined;

  const count = Number(value.slice(value.indexOf("=") + 1));
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error("--expected-record-count must be a non-negative integer.");
  }
  return count;
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is required; no database credentials are printed.",
    );
  }

  const expectedRecordCount = readExpectedCount(process.argv.slice(2));
  const sql = neon(databaseUrl);

  // This script intentionally issues SELECT statements only.
  const [
    countsRows,
    missingRows,
    orphanRows,
    invalidRows,
    duplicateUrlRows,
    duplicateHashRows,
    runRows,
  ] = await Promise.all([
    sql`SELECT
      (SELECT count(*)::int FROM gazette_records) AS "recordCount",
      (SELECT count(*)::int FROM gazette_records r WHERE r.source_pdf_url IS NOT NULL AND r.source_pdf_url <> '') AS "officialPdfUrlCount",
      (SELECT count(*)::int FROM source_documents) AS "documentCount",
      (SELECT count(*)::int FROM gazette_record_documents WHERE relationship_type = 'primary_pdf') AS "primaryLinkCount",
      (SELECT count(*)::int FROM gazette_records r WHERE EXISTS (
        SELECT 1 FROM gazette_record_documents rd
        WHERE rd.record_id = r.id AND rd.relationship_type = 'primary_pdf'
      )) AS "recordsWithPrimaryCount",
      (SELECT count(*)::int FROM gazette_records r WHERE NOT EXISTS (
        SELECT 1 FROM gazette_record_documents rd
        WHERE rd.record_id = r.id AND rd.relationship_type = 'primary_pdf'
      )) AS "missingPrimaryCount"`,
    sql`SELECT r.id, r.gazette_number AS "gazetteNumber",
      r.source_pdf_url AS "sourcePdfUrl"
      FROM gazette_records r WHERE NOT EXISTS (
        SELECT 1 FROM gazette_record_documents rd
        WHERE rd.record_id = r.id AND rd.relationship_type = 'primary_pdf'
      ) ORDER BY r.created_at LIMIT 100`,
    sql`SELECT d.id, d.sha256 FROM source_documents d
      WHERE NOT EXISTS (
        SELECT 1 FROM gazette_record_documents rd WHERE rd.document_id = d.id
      )
      ORDER BY d.created_at LIMIT 100`,
    sql`SELECT id, sha256, canonical_pdf_url AS "canonicalPdfUrl",
      byte_size AS "byteSize"
      FROM source_documents
      WHERE sha256 !~ '^[0-9a-f]{64}$'
        OR canonical_pdf_url !~ '^https://(www[.])?sikkim[.]gov[.]in/uploads/Gazette/'
        OR byte_size IS NULL OR byte_size < 0
      ORDER BY created_at LIMIT 100`,
    sql`SELECT canonical_pdf_url AS value, count(*)::int AS occurrences
      FROM source_documents
      GROUP BY canonical_pdf_url HAVING count(*) > 1
      ORDER BY occurrences DESC LIMIT 100`,
    sql`SELECT sha256 AS value, count(*)::int AS occurrences
      FROM source_documents
      GROUP BY sha256 HAVING count(*) > 1
      ORDER BY occurrences DESC LIMIT 100`,
    sql`SELECT id, status, cursor_page AS "cursorPage",
      records_seen AS "recordsSeen",
      records_inserted AS "recordsInserted",
      records_updated AS "recordsUpdated",
      records_failed AS "recordsFailed",
      created_at AS "createdAt", started_at AS "startedAt",
      last_attempt_at AS "lastAttemptAt", finished_at AS "finishedAt"
      FROM ingestion_runs ORDER BY created_at DESC LIMIT 1`,
  ]);

  const latest = runRows[0];
  const latestRun = latest
    ? {
        id: latest.id,
        status: latest.status,
        cursorPage: Number(latest.cursorPage),
        recordsSeen: Number(latest.recordsSeen),
        recordsInserted: Number(latest.recordsInserted),
        recordsUpdated: Number(latest.recordsUpdated),
        recordsFailed: Number(latest.recordsFailed),
        createdAt: latest.createdAt,
        startedAt: latest.startedAt,
        lastAttemptAt: latest.lastAttemptAt,
        finishedAt: latest.finishedAt,
      }
    : null;

  const report = summarizeArchiveAudit(
    {
      counts: countsRows[0] ?? {},
      missingPrimary: missingRows,
      orphanDocuments: orphanRows,
      invalidDocuments: invalidRows,
      duplicateUrls: duplicateUrlRows,
      duplicateHashes: duplicateHashRows,
      latestRun,
    },
    { expectedRecordCount },
  );

  const output = process.argv.includes("--json")
    ? JSON.stringify(report, null, 2)
    : formatArchiveAudit(report);
  process.stdout.write(output + "\n");
  if (!report.passed) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write(
    `Archive audit failed: ${error instanceof Error ? error.message : "unknown error"}\n`,
  );
  process.exitCode = 2;
});
