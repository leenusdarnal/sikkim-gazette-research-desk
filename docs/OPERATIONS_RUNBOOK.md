# Gazette Desk — Operations and Recovery Runbook

**Reconciled:** 9 December 2026  
**Production:** https://gazette-desk.vercel.app  
**Database:** Neon PostgreSQL (production branch)

## 1. Architecture and data boundaries

The persistent Gazette archive is metadata-only. It stores Gazette listing metadata, official PDF URLs, SHA-256 fingerprints, file sizes and provenance relationships.

The database does not store PDF binaries, extracted page text, OCR output or server-side page-text indexes. Do not add server-side PDF extraction or persistent OCR storage. Browser-local PDF text extraction and bounded, user-initiated OCR are temporary reader features and do not change the archive data model.

The official Gazette portal and linked official PDF remain the sources of record. Preserve listing/PDF discrepancies and investigate them; do not silently rewrite metadata or infer legal effect.

## 2. Safe read-only archive audit

Run from a trusted development/operations environment with a least-privilege database role that has SELECT access to the archive tables:

```sh
DATABASE_URL="$DATABASE_URL" npm run audit:archive
DATABASE_URL="$DATABASE_URL" npm run audit:archive -- --json
DATABASE_URL="$DATABASE_URL" npm run audit:archive -- --expected-record-count=12010
```

The audit reads:
- Gazette record, source-document and primary-PDF relationship counts.
- Gazette records missing a primary-PDF relationship (with a bounded internal sample).
- Source documents not linked to any Gazette record.
- SHA-256 format, official PDF URL prefix and byte-size validity.
- Duplicate canonical PDF URLs and SHA-256 values.
- The latest ingestion run's status, cursor, counters and timestamps.

**Safety guarantees:** the audit issues SELECT statements only. It does not call cron routes, update ingestion state, repair relationships, create records, change Neon settings or access `CRON_SECRET`. It never prints `DATABASE_URL` or authorization values. Do not paste credentials into commands, tickets, chat or logs.

Warnings are not automatically corruption:
- Missing primary-PDF links can simply mean fingerprinting is still pending.
- Duplicate URL/hash findings are review candidates; do not merge Gazette listing rows automatically.
- An orphan source document may need investigation before any cleanup.
- A queued/running ledger row is not by itself proof of a stuck lease; compare timestamps and the worker's lease/retry semantics.
- An optional expected record count is an operator-supplied comparison baseline, not a timeless authoritative total. A difference triggers a warning only.

Invalid SHA-256, non-official PDF URL or null/negative byte size is reported as an integrity error and returns exit code 1. Configuration/query failures return exit code 2. The default audit does not fail merely because the historical backfill or fingerprint coverage is incomplete.

## 3. Scheduled ingestion and fingerprinting

Authenticated routes:
- `/api/cron/ingest` — reads official Gazette listing metadata and persists metadata/run-ledger progress.
- `/api/cron/archive-documents` — fetches official PDF bytes transiently to calculate SHA-256 and file size, then discards the bytes.

Current code limits each invocation to up to 25 metadata pages or 100 PDF fingerprints, respectively, within a shared 50-second work budget under a 60-second function limit. Per-request timeouts and source response times can reduce actual throughput. These limits are maximums, not a guarantee that each invocation reaches the maximum.

Configured Vercel schedule:
- 02:00 UTC (07:30 IST): metadata ingestion.
- 03:00 UTC (08:30 IST): PDF fingerprinting.

Both routes require the configured `CRON_SECRET`. Never read, decrypt, copy, log, disclose or place it in a URL or repository. Do not manually invoke production cron as part of routine diagnosis. Use a trusted existing scheduler/runtime and approved secret handling if a controlled authenticated test is separately authorized.

For operational verification, inspect the run ledger and confirm:
1. A run was recorded for the expected schedule window.
2. Status, cursor and counters progressed consistently.
3. Page retries and record-level failures are understood.
4. Final-page detection agrees with the official portal.
5. Metadata counts reconcile with the portal's current source count.
6. PDF fingerprint coverage and primary relationships are measured independently.
7. Repeated runs are idempotent and do not create duplicate records/links.

Do not call the historical corpus complete until the source count, final page, terminal run status and fingerprint coverage have been reconciled.

## 4. Readiness, liveness and security

- `GET /api/health` is an application liveness check.
- `GET /api/ready` performs a minimal database connectivity check. HTTP 200 does not prove ingestion or archive completeness.
- Unauthenticated cron requests should be rejected. Do not weaken the auth gate to simplify smoke tests.
- Never log `CRON_SECRET`, `DATABASE_URL`, authorization headers, raw database errors or credential-bearing URLs.
- Keep PDF source allowlisting, redirect bounds, byte-range validation and response-size caps intact.

## 5. Backups and recovery

Backup coverage and recoverability must be verified against the actual Neon account/project configuration. Do not infer backup retention from generic plan descriptions.

Before production sign-off:
1. Record the selected plan, point-in-time history window, snapshot policy, retention, costs and restore granularity.
2. Approve RPO, RTO, retention, encryption/key custody and authorized operators.
3. Select an independent encrypted backup destination if required by the approved policy.
4. Perform a restore rehearsal into an isolated Neon branch or non-production database—never over production.
5. Verify schema, migrations, constraints, indexes, row counts and representative Gazette/document relationships.
6. Run read-only archive search/detail and readiness checks against the isolated restore.
7. Record restore duration, recovery point, errors and owner sign-off; then remove the isolated branch safely.

A database backup protects the metadata index and provenance links. It does not replace the official Gazette PDFs as source documents.

## 6. Monitoring and incident response

Monitor liveness and database readiness separately. For ingestion, retain run ID, status, cursor, records seen/inserted/updated/failed and timestamps. Alert on missed expected runs, repeated failures, unexplained cursor stagnation, unexpected throughput changes and database unavailability.

Assign a primary and backup operational owner, alert destination, response hours and escalation procedure. Review Neon compute/storage/transfer and Vercel function/cron usage against the selected plans. Do not claim monitoring or backup readiness until ownership and recovery evidence are recorded.

For suspected data-integrity problems:
1. Run the read-only audit and preserve its JSON output in an approved restricted location.
2. Compare findings with the official portal and source PDFs.
3. Identify whether the finding is incomplete processing, an upstream discrepancy, a duplicate candidate or actual invalid metadata.
4. Propose a narrowly scoped, reviewed repair separately. Never turn the audit command into an automatic repair job.
5. Verify the repair with a fresh read-only audit and regression tests.

## 7. Release and rollback checklist

- GitHub Actions CI passes for the exact merge commit.
- Vercel production deployment is READY for that commit.
- Production route smoke tests pass; readiness is not mistaken for data completeness.
- Cron authentication remains fail-closed.
- No secret or personal data is present in logs, artifacts or documentation.
- Archive metadata and PDF relationship integrity have been audited.
- Backup/restore, monitoring, security, accessibility and access-policy release gates are explicitly recorded.
- Rollback target and owner are known before a production schema or ingestion change.

## 8. Known release gates

The following remain open until new evidence is recorded: historical metadata backfill and PDF fingerprint coverage reconciliation; independent backup and restore rehearsal; monitoring/alert ownership; independent security review; real-browser and physical Android/iOS QA; screen-reader and WCAG 2.2 AA review; OCR accuracy and memory/performance checks; and the public/restricted access decision. Do not mark the service production-ready solely because the application is deployed or `/api/ready` returns HTTP 200.
