# Gazette Desk — Operations and Recovery Runbook

**Reconciled:** 29 December 2026  
**Database:** Neon PostgreSQL (production branch)

## 1. Architecture and data boundaries

The persistent Gazette archive is metadata-only. It stores Gazette listing metadata, official PDF URLs, SHA-256 fingerprints, file sizes and provenance relationships.

The database does not store PDF binaries, extracted page text, OCR output or server-side page-text indexes. Do not add server-side PDF extraction or persistent OCR storage. The browser reader extracts selectable text locally. Scanned-PDF OCR is outside approved product scope; do not add OCR engines, workers, WASM cores, language data or OCR UI/runtime.

The official Gazette portal and linked official PDF remain the sources of record. Preserve listing/PDF discrepancies and investigate them; do not silently rewrite metadata or infer legal effect.

### Deployment controls and explicit release authorization

Vercel is the sole hosting and production runtime platform. GitHub Pages is not a deployment target.

The required Vercel project-level release gates are:

- **Automatic Git deployments skipped:** configure the Custom Ignored Build Step to return success (`exit 0`) so Git-triggered builds are canceled rather than published.
- **Preview deployments disabled** in the Vercel project settings.
- GitHub Actions remains enabled for pull requests and pushes. CI runs type checking, lint, tests and the production build; it does not deploy.
- A merge to `main`, a pushed branch or a green CI result is **not** authorization to deploy. A production deployment requires an explicit request from the project owner.

These are Vercel project settings, not `vercel.json` settings. Verify the live project configuration before relying on these gates; this runbook text alone does not prove that the dashboard settings are active. Do not pause the project, disconnect Git or remove scheduled functions as a substitute for disabling automatic deployments.

Only after the owner explicitly requests a deployment may an authorized operator deploy the approved commit. Verify the resulting Production deployment is READY and confirm the production aliases and health/readiness routes. Do not create Preview deployments. Preserve the scheduled ingestion and fingerprinting definitions in `vercel.json`.

## 2. Safe read-only archive audit

Run from a trusted development/operations environment with a least-privilege database role that has SELECT access to the archive tables:

```sh
DATABASE_URL="$DATABASE_URL" npm run audit:archive
DATABASE_URL="$DATABASE_URL" npm run audit:archive -- --json
```

The official modern Gazette portal's unfiltered listing returned `totalRecords=12015` on 22 December 2026. This is a source listing-row count, not a database count and not a distinct-instrument count. The audit CLI's optional `--expected-record-count` argument compares against `gazette_records` and must receive an independently established database-row baseline, never the portal's 12,015 value.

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

Configured Vercel Schedules:
- `gazette-metadata-ingestion`: `0 2,14 * * *` — metadata ingestion twice daily, nominally 02:00 and 14:00 UTC (07:30 and 19:30 IST).
- `gazette-pdf-fingerprinting`: `0 */6 * * *` — PDF fingerprinting every six hours, nominally 00:00, 06:00, 12:00 and 18:00 UTC.

Both path targets explicitly use GET to preserve the existing route handlers. The fingerprint schedule is more frequent than the former daily Cron Job to reduce the outstanding backfill while retaining bounded work per invocation. On the Vercel Hobby plan, schedule delivery has a 15-minute jitter window; these are nominal times, not exact execution guarantees. Together, the two schedules represent about 180 scheduled invocations in a 30-day month (60 metadata runs and 120 fingerprinting runs). Each invocation remains capped at 100 PDFs and a 50-second work budget; observed historical daily throughput is not a guaranteed future rate.

Both routes require the configured `CRON_SECRET`. Vercel Schedules path targets supply the same `Authorization: Bearer <CRON_SECRET>` header when that variable is configured. Never read, decrypt, copy, log, disclose or place it in a URL or repository. Do not manually invoke production schedules as part of routine diagnosis. After deployment, verify activation and execution history in Vercel Observability → Schedules, then independently verify increased fingerprint coverage through a read-only Neon audit. Do not mark the new cadence operational until an actual scheduled execution is observed.

For operational verification, inspect the run ledger and confirm:
1. A run was recorded for the expected schedule window.
2. Status, cursor and counters progressed consistently.
3. Page retries and record-level failures are understood.
4. Final-page detection agrees with the official portal.
5. Metadata counts reconcile with the portal's current source count.
6. PDF fingerprint coverage and primary relationships are measured independently.
7. Repeated runs are idempotent and do not create duplicate records/links.

Do not call the historical corpus complete until the source count, final page, terminal run status and fingerprint coverage have been reconciled.

### Main portal cursor and historical page-334 finding — 22 December 2026

The latest ingestion run is queued at cursor page 334. In this worker, `cursor_page` is the next page to request: after page 333, the next scheduled invocation should request PageNo=334. Live unfiltered portal reads show ten rows on pages 333, 334 and 335. Page 334 contains repeated Gazette numbers (66, 69 and 70) attached to distinct titles/classifications and official PDF links; nine rows display dates from 28 February through 5 March 2020. Page 335 contains additional February 2020 rows. The database's current date range is 12 March 2020–27 November 2026, so the earlier listing rows require identity/date reconciliation by title, displayed date, department, classification and official PDF URL. Never infer identity from Gazette number alone.

The unfiltered portal exposes `totalRecords=12015` on pages 334 and 1202. Page 1201 contains ten rows, page 1202 contains five, and page 1203 returns no records. Thus the modern portal has 1,202 pages and page 1202 is the final page; the last sampled entry is dated 8 September 1975. There are 869 pages from cursor 334 through page 1202. At 25 pages per invocation and two scheduled metadata runs per day, at least 18 fully productive calendar days are required; the 50-second budget, upstream latency and retries can extend this. After the current run reaches page 1202 and completes, the next scheduled invocation starts a fresh scan from page 1. The source boundary is confirmed, but production ingestion still needs to advance through the remaining pages and record terminal ledger status.

When the scheduled ingestion continuation runs, verify that it starts from PageNo=334 and that the cursor advances over subsequent pages. The official source boundary is already established independently: page 1202 has five rows and page 1203 returns no records. Production ingestion still needs to reach page 1202 and record the terminal ledger state. Do not manually invoke the authenticated production route for this verification.

The official portal exposes a separate Old Durbar Gazette Notification page. Its HTML was retrievable on 22 December 2026 and exposes a GET form with fields `SearchTerm`, `searchMonth` and `searchYear`; the year selector includes at least 1850–1863. The initial result grid and sampled requests for 2024, 1975, 1850, January 2024, 1890, 1900, 1931, 1950 and 1974 all returned “Oops! No Record found.” This only establishes what the public page returned during those checks; it does not establish that the collection is empty. The successful query syntax, grid schema, pagination, actual records, document URLs and year coverage remain unresolved. Do not create placeholder records or guess direct PDF URLs.

The official Sikkim State Archives page describes a separate physical collection of Durbar-period records from 15 secretariat departments, with listed date ranges including 1890–1974. The page says consultation is by permission for bona fide research scholars. Those holdings are not a verified public digital Gazette dataset. Do not automate access to those holdings absent an authorised digital publication and applicable permission.

### GD-111 — Old Durbar Gazette source discovery

Treat the modern Gazette listing and the Old Durbar Gazette page as separate sources. The Old Durbar page's HTML and GET form were read on 22 December 2026. The form fields are `SearchTerm`, `searchMonth` and `searchYear`; the year selector includes at least 1850–1863. The initial grid and the tested year/month query requests returned “No Record found.” The data retrieval contract is therefore not validated. Do not infer an empty collection, fabricate rows, or add a new scraper based on this observation alone.

Before integration, capture at least one successful result page and document the request parameters, result columns, pagination/final-page behavior, stable record identity, official document URL pattern, source provenance and overlap with modern Gazette entries. Add fixtures and regression tests for successful results, empty results, malformed rows, inaccessible documents and duplicate identities. Retain official URLs and preserve each source's displayed values.

The Culture Department's Sikkim State Archives page describes physical Durbar-period holdings in 15 departments and permission-based consultation. It is a distinct physical archive collection, not evidence of a public machine-readable Gazette PDF source. Do not automate access to those holdings absent an authorised digital publication and applicable permission.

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

The following remain open until new evidence is recorded: historical metadata backfill and PDF fingerprint coverage reconciliation; independent backup and restore rehearsal; monitoring/alert ownership; independent security review; real-browser and physical Android/iOS QA; screen-reader and WCAG 2.2 AA review; and the public/restricted access decision. Do not mark the service production-ready solely because the application is deployed or `/api/ready` returns HTTP 200.


## Gazette PDF fingerprint reconciliation and ingestion run-state diagnostics

### Historical production baseline — 9 December 2026

The production review used read-only Neon SQL. It recorded 80 Gazette rows and 80 non-empty official PDF URLs, one `source_documents` row, one `primary_pdf` relationship, and 79 Gazette rows without a primary-PDF relationship. There were zero orphan source documents, duplicate canonical URL groups, duplicate SHA-256 groups or invalid stored hash/URL/file-size values. This is an audit snapshot, not proof that every official PDF is reachable.

A sandbox HTTP sample of Gazette PDFs 363, 362 and 384 returned HTTP 200 with `application/pdf`. It verifies only those three URLs. The audit did not write any source-document or Gazette relationship rows.

### Previous read-only production snapshot — 22 December 2026

The 22 December live Neon audit recorded 3,290 Gazette records, all with official PDF URLs; 867 unique source-document rows; 887 primary-PDF relationship rows covering 887 distinct records; and 2,403 records still missing primary-PDF links (26.96% of the current database rows). The official portal's unfiltered listing baseline is 12,015 rows across 1,202 pages (nominal 27.4% database/source row-count ratio, not an exact completeness measure). It found zero orphan documents, duplicate canonical URL groups, duplicate SHA-256 groups or invalid document metadata. The exact invalid-document predicate used by `scripts/audit-archive.mjs` was applied: SHA-256 must be 64 lowercase hexadecimal characters, the URL must be under the official Sikkim Gazette uploads path, and byte size must be non-null and non-negative.

Twenty source-document identities are linked to two Gazette records each. Thirteen of those relationships have different record-level and document-level URLs. This is consistent with the implementation's intentional SHA-256 content deduplication: each record's PDF URL is fetched and hashed; when the bytes match an existing SHA-256, its existing document identity is reused. The Gazette record continues to retain its own official `source_pdf_url`. Do not classify this as corruption solely from the URL difference.

The latest ingestion row is `dcccbcfd-a297-4a90-95e1-b05fbc7c752b`, status `queued`, cursor page 334, 3,290 seen, 3,285 inserted, 5 updated and zero failed. Its `last_attempt_at` is `2026-12-22T02:52:12.832Z`; `started_at` and `finished_at` are null. The latest fingerprint timestamp is `2026-12-22T03:52:55.484Z`; 67 source-document rows were fingerprinted on 22 December. This proves recent progress, not completion of the remaining backfill. The six-hourly fingerprint schedule and twice-daily metadata schedule are configured in Vercel; verify their first post-change scheduled executions through run-ledger and read-only coverage evidence.

From 9–22 December, daily fingerprint counts ranged from 53 to 69 under the former daily 03:00 UTC schedule. Since the 22 December deployment, Vercel is configured to invoke fingerprinting every six hours (`0 */6 * * *`, nominally 00:00, 06:00, 12:00 and 18:00 UTC). The 23 December read-only refresh below subsequently observed two fingerprint activity windows aligned with the new cadence. Each invocation remains bounded to a 50-second work budget and at most 100 documents. Do not call GD-1002 complete until all reachable URLs are linked and a fresh audit confirms zero missing links; identify inaccessible upstream URLs separately.

### Latest read-only production refresh — 23 December 2026, 01:10 UTC

This audit used read-only SELECT statements against the production Neon branch. It did not call either authenticated cron route or mutate production data.

| Measure | 23 Dec 2026, 01:10 UTC |
|---|---:|
| Gazette records | 3,290 |
| Records with official PDF URLs | 3,290 / 3,290 |
| Source-document rows | 988 |
| Primary-PDF relationship rows | 1,013 |
| Distinct Gazette records linked | 1,013 |
| Records missing a primary-PDF relationship | 2,277 |
| Orphan source documents | 0 |
| Duplicate canonical URL groups | 0 |
| Duplicate SHA-256 groups | 0 |
| Invalid SHA-256 / official URL / byte-size rows | 0 |

The 988 document identities comprise 963 documents linked to one Gazette record and 25 documents linked to two records each. Thirteen record-level official PDF URLs differ from the shared canonical URL for their document identity. This is consistent with content-hash deduplication: each Gazette record retains its own official `source_pdf_url`, while the document row stores one canonical URL for the shared SHA-256 identity.

The source-document `fetched_at` distribution contains 56 rows in the 22 December 18:00 UTC hour and 65 rows in the 23 December 00:00 UTC hour. These two post-deployment windows align with the configured six-hour fingerprint schedule and increased the source-document count from 867 to 988. The 188 documents fetched in the preceding 24 hours also include 67 from the earlier 22 December 03:00 UTC batch. This is database evidence of fingerprint activity, not a direct Vercel cron execution receipt; the Hobby runtime-log retention window did not provide historical invocation logs for those windows.

The metadata ingestion ledger remains queued at cursor page 334 (the next page to request), with 3,290 records seen, 3,285 inserted, 5 updated and zero failed. `last_attempt_at` remains `2026-12-22T02:52:12.832Z`; `started_at` and `finished_at` are null. No post-deployment metadata invocation was present in the ledger at audit time. The next nominal schedule is 23 December 02:00 UTC (07:30 IST). Verify that it advances the cursor before updating GD-304.

GD-1002 remains In Progress: 2,277 Gazette records still lack a primary-PDF relationship. Do not mark it complete until a fresh audit shows zero missing links for reachable official PDFs and separately identifies inaccessible upstream URLs.

### Fingerprinting worker behaviour

The fingerprint worker processes at most 100 records per invocation within a 50-second request budget. It fetches only allowlisted official Gazette PDF URLs, verifies the PDF response and size limits, calculates SHA-256 and byte size, and persists document identity plus a `primary_pdf` relationship. PDF bytes are discarded; no extracted text, OCR output or PDF binaries are stored in the archive database.

Each authorized fingerprint batch emits one sanitized Vercel runtime event named `gazette_pdf_fingerprinting_batch` with status, processed/archived/failed counts, continuation/budget flags and aggregated allowlisted failure codes. An unexpected batch-level failure emits `gazette_pdf_fingerprinting_failed` with only a coarse error category. Logs deliberately exclude Gazette/document IDs, source URLs, hashes, response headers, raw exceptions and secrets. On Vercel Hobby, runtime logs have a short retention window (one hour); inspect them soon after the scheduled run. These events are operational telemetry, not a durable fingerprint run ledger. Use the read-only Neon audit for persistent coverage and integrity evidence.

A failed or unavailable PDF is recorded as a sanitized per-record failure and excluded only from the current invocation. The worker continues to later rows. Failed rows remain unlinked and eligible for retry on the next scheduled invocation. A partial result is expected while records remain or a source fails; verify a subsequent invocation and rerun the read-only audit rather than marking the archive complete from one partial batch.

### Ingestion run-state semantics

- `started_at` represents the current active worker lease only. It is set on a successful compare-and-set claim and cleared on queued handoff or terminal completion.
- `last_attempt_at` records the most recent claim/attempt and survives queued handoffs and retry release.
- A queued row with a saved cursor is a continuation awaiting another scheduled invocation, not an active lease.
- A queued row becomes overdue after 26 hours from its last attempt. A running lease becomes stale after 10 minutes and may be reclaimed only after compare-and-set against the observed lease timestamp.
- Page outcomes are idempotently upserted into the per-run ledger. Run counters are derived from that ledger, so retrying a page does not inflate seen/inserted/updated totals.

The production run reviewed on 9 December 2026 was `dcccbcfd-a297-4a90-95e1-b05fbc7c752b`, status queued, cursor 9, 80 seen/inserted, zero failed and no finish timestamp. The old populated `started_at` value was preserved in `last_attempt_at`; after the additive migration, the queued row has `started_at=NULL`.

### Verification sequence after release

1. Confirm migration `0004_ingestion_last_attempt_at.sql` is applied and `last_attempt_at` is backfilled.
2. Verify the production deployment is READY and the fingerprint/ingest cron routes remain protected. Do not expose or manually handle `CRON_SECRET`.
3. Allow the scheduled fingerprinting worker to run. It should return per-record results, skip a failed record for that invocation and continue through other unlinked records.
4. Run the read-only archive audit. Confirm primary-PDF coverage increases, missing links decrease, and duplicate/orphan/invalid counts remain zero.
5. Allow the scheduled ingestion continuation to claim its queued cursor. Confirm `started_at` is set only while running, `last_attempt_at` advances on claim, and queued/terminal states clear the active lease.
6. Do not mark GD-1002 complete until a fresh production audit shows zero missing links for available/reachable official PDFs. Report inaccessible upstream PDFs separately rather than fabricating fingerprint rows.

The CLI audit is read-only and does not trigger cron or repair relationships. Keep the production report timestamped; the 9 December snapshot must not be treated as current after a worker run.


## Repository and deployment baseline — 23 December 2026

PR #101 (ForgeKit engineering workflow), PR #100 (accessibility regression contracts) and subsequent batches through PR #110 are merged. GitHub Actions CI #756 passed for main commit `e73406a94b730735d6dbca25b013fe9a65264625`, and Vercel reports the matching production deployment as READY. The live `/api/health` and `/api/ready` endpoints returned HTTP 200; unauthenticated `/api/cron/ingest` returned HTTP 401. These results establish a stable deployed code baseline and cron authorization gate; they do not establish historical archive completeness, WCAG conformance or release acceptance.


## Live production archive snapshot — 30 December 2026, approximately 18:02 UTC

A read-only Neon audit after PR #140 recorded 7,258 Gazette records, 2,640 source-document identities and 2,722 primary-PDF relationship rows covering 2,722 records. A total of 4,536 records remain without a primary-PDF relationship (37.51% coverage). The audit found zero orphan source documents, zero duplicate canonical URL groups, zero duplicate SHA-256 groups and zero invalid hash/canonical URL/content-type/byte-size rows. No explicit Gazette relationship evidence rows were present.

Latest ingestion ledger row: `dcccbcfd-a297-4a90-95e1-b05fbc7c752b`; status `queued`; cursor page 734 (next page to request); 7,258 seen, 7,227 inserted, 31 updated, zero failed; `started_at=NULL`; `last_attempt_at=2026-12-30T14:12:24.802Z`. A queued row with no active lease is a continuation awaiting a later scheduled invocation, not a stuck active worker. This audit did not invoke the authenticated cron route or mutate production data.

The missing 4,536 links are not yet classified by reachability. Do not mark fingerprinting complete until reachable official PDFs are linked and inaccessible/invalid upstream sources are reported separately. Continue to use the read-only audit; do not manually repair relationships or invoke cron outside the approved schedule.

## PR #140 release verification — 30 December 2026

PR #140 merged as `49ba47a6322b46a8ae7bc738a52fee55bed00028`. PR CI #934 and main CI #935 passed install, Svelte check, Prettier lint, tests and build. Vercel production deployment `dpl_7XfBs6J7KMmCvJ4JTTHP96y6ShTD` is READY for that exact commit.

Post-deployment browser verification on Gazette No. 384 confirmed first-open PDF rendering without the prior canvas-in-use error, metadata comparison, zoom in/out, close-button dismissal and Escape dismissal. The underlying detail page remained intact after both close paths. The browser reported a 1920×972 viewport despite a mobile-emulation request, so this is functional desktop verification only; it is not a measured mobile geometry pass. A mobile screenshot capture contained rendering artefacts and is not valid visual evidence.


## Fingerprinting batch and reachability update — 30 December 2026, 18:06 UTC

A read-only production audit after the scheduled fingerprinting invocation recorded 7,258 Gazette records, all with official PDF URLs; 2,694 source-document identities; 2,778 primary-PDF relationships covering 2,778 records; and 4,480 records still unlinked (38.28% coverage). Integrity remained clean: zero orphan document rows, duplicate canonical URL groups, duplicate SHA-256 groups or invalid document metadata. There are 119 repeated record-level PDF URL groups covering 271 records; 179 of those records remain unlinked.

Vercel runtime logs recorded the scheduled event `gazette_pdf_fingerprinting_batch` at `2026-12-30T18:05:56.052Z` on production deployment `dpl_7XfBs6J7KMmCvJ4JTTHP96y6ShTD`:
- `status=partial`, 61 records processed, 56 archived and 5 failed.
- `hasMoreRecords=true`; the worker reached its 50-second work budget.
- Sanitized failures: four `PDF_SOURCE_UNAVAILABLE`, one `PDF_TIMEOUT`.
- The runtime event intentionally contains no record IDs or URLs; do not correlate a particular error code to a Gazette based on timestamp/order alone.

The primary-PDF coverage by year is now 2026: 327/327; 2025: 463/466; 2024: 565/565; 2023: 517/518; 2022: 561/561; 2021: 345/426. The 2020–2013 cohorts remain unlinked at this snapshot. This is the worker's current queue frontier, not a declaration that every older source PDF is unavailable.

Bounded live probes found both dead links and accessible files among the unlinked queue. Four recent unlinked samples returned HTTP 404: `152_20250802.pdf`, `52_20260805.pdf`, `20_20250328.pdf` and `465_20240807.pdf`. A repeated 2019 source URL `mmmm_20190409.pdf` also returned 404. In contrast, 2021 files `85_20240706.pdf`, `83_20240706.pdf`, `82_20240706.pdf`, `81_20240706.pdf`, `80_20240706.pdf`, `335_20240715.pdf`, `74_20240706.pdf`, and the 2020 file `457_20240703.pdf` returned valid PDFs (HTTP 200). The production `/api/pdf` proxy separately returned HTTP 200 for 85, 83 and 457. These probes are read-only and do not insert archive links.

Operational interpretation:
1. The scheduled worker is executing and advancing through the unlinked queue; 56 records were archived in the latest invocation.
2. Permanent-looking 404 samples and transient timeouts must remain distinct. A single 404 probe is current availability evidence, not proof that the file can never be restored.
3. Do not invoke `/api/cron/archive-documents` manually. Allow the six-hour Vercel schedule to continue and perform later SELECT-only audits.
4. Reconcile coverage and integrity again after a subsequent scheduled batch. Do not mark GD-1002 complete until reachable official PDFs are linked and unavailable sources are classified separately.

The metadata ingestion ledger is independent: run `dcccbcfd-a297-4a90-95e1-b05fbc7c752b` remains queued at cursor page 734 (next page), 7,258 seen, 7,227 inserted, 31 updated and zero failed; active lease is null; last attempt is `2026-12-30T14:12:24.802Z`. The existing twice-daily schedule remains responsible for continuing that backfill.


## Verified Gazette source-link correction cases — 30 December 2026

This review used the official Gazette listing/search, direct PDF fetches, production PDF proxy and indexed-archive search. One narrowly guarded production `source_pdf_url` correction was applied after exact source identity and PDF-content verification. No source-document or relationship rows were manually inserted.

### Gazette No. 52 — source URL corrected; fingerprint relationship pending

Production record `63d95486-0780-4f17-a213-e53bc5fa4827` is Gazette No. 52, Home Department, listed 20 March 2025. Its old official URL `https://sikkim.gov.in/uploads/Gazette/52_20260805.pdf` returned HTTP 404.

The current official Gazette search shows a same-date, same-department entry with href `https://sikkim.gov.in/uploads/Gazette/52_20250429.pdf`. The replacement is an official 2-page PDF (HTTP 200); its first page identifies Gazette No. 52, 20 March 2025, Home Department and **No. 26/HOME/2025 dated 20/03/2025**. The production PDF proxy independently returned HTTP 200 and parseable PDF content.

**Guarded update applied at 2026-12-30T18:33:21.500Z UTC:** only the identified row was updated, conditional on its ID, Gazette number, department, listed date, exact old URL and absence of a primary-PDF relationship. Its `source_pdf_url` now points to `https://sikkim.gov.in/uploads/Gazette/52_20250429.pdf`. No primary-PDF relationship was inserted manually.

A read-only post-update check confirmed the SHA-256 identity already exists: document `a08b9ae5-0f6c-4d51-b362-59258546eb61`, SHA-256 `a8899696766769a8aa7cff5a2cb7ab1cf7e382f2c995728f18aaa0e6a97795fe`, 36,340 bytes, `application/pdf`, fetched 20 December 2026. It is currently linked to a sibling record `82a25885-b5d9-403c-b5cb-03df60881dc8` with the same Gazette/date/department/notification. The corrected target row still lacks its own primary-PDF relationship. The scheduled fingerprint worker should fetch/hash or reuse the existing hash and create the target relationship through the normal path. Immediately after the URL correction the aggregate remained 2,778 linked / 4,480 missing.

The official portal displays two similar No. 52 / Home Department rows for the same date with different download URLs. Preserve this source duplication as a provenance discrepancy.

### Gazette No. 152 — exact record still unavailable

Production record `9fac9a42-c727-4194-a54d-9d98350d5e9f` is Gazette No. 152, Finance Department, 21 May 2025, title `The Sikkim Goods and Service Tax Act NO: 22/2024-GST/SIKKIM 152`. The official portal exposes the same href as the database, `https://sikkim.gov.in/uploads/Gazette/152_20250802.pdf`; direct fetch is HTTP 404 and the production PDF proxy returns HTTP 502 because the upstream is 404. A search result for Gazette No. 150 on the same day is a different record and must not be substituted. No exact alternate was verified.

### Gazette No. 20 — exact record still unavailable

Production record `1817ca52-664b-45e7-894e-661b776e05c1` is Gazette No. 20, Sikkim Legislative Assembly, 17 February 2025, Notification No. 713/COM/SLAS dated 14.02.2025 (Committee on Estimates 2024–2025). The official portal exposes the same href as the database, `https://sikkim.gov.in/uploads/Gazette/20_20250328.pdf`; direct fetch returns HTTP 404 and the production PDF proxy returns HTTP 502. Indexed-archive searching did not identify an exact alternate copy. No source URL or relationship was changed for this record.

### Handling

- Allow the next scheduled fingerprint run to process the corrected No. 52 row; verify that its primary-PDF relationship appears before reducing the missing-link count.
- Keep Nos. 152 and 20 as `official listing found; current PDF unavailable; no alternate verified`. Escalate to the issuing/source department for corrected official links or re-publication.
- Never match or replace a Gazette using its number alone; require title, department, publication date and, where available, notification number to agree.
- Do not manually insert source-document or primary-PDF relationship rows, use a derivative archive copy as the canonical official source, or reduce the missing-link count based on a candidate URL.
- A fresh read-only audit is required after the next scheduled fingerprint batch. GD-1002 remains In Progress.


## Production archive operational check — 31 December 2026, 01:01 IST

A read-only SELECT audit on production Neon project `green-rain-40783204`, default branch `br-still-firefly-bcnlwgae`, database `neondb` recorded 7,258 Gazette records, 2,694 source-document rows, 2,778 primary-PDF links and 4,480 records without a primary link (38.28% coverage). All Gazette rows have official PDF URLs. Integrity checks: zero orphan source documents, duplicate canonical URL groups, duplicate SHA-256 groups or invalid document metadata. Repeated record-level URL groups: 120 groups / 273 records / 180 unlinked.

Nineteen unlinked records already have an exact URL match in the source-document table, and those URLs are already linked to another Gazette row. This includes the corrected Gazette No. 52 record. Do not create relationships manually; let the regular fingerprint worker process these rows.

The latest metadata ingestion ledger row is still queued at cursor 734 (next page), records seen 7,258, inserted 7,227, updated 31, failed 0, no active lease, last attempt `2026-12-30T14:12:24.802Z`. The next scheduled invocation is 31 Dec 02:00 UTC (07:30 IST, plus schedule jitter). The cursor has not yet been observed advancing.

Database `fetched_at` records show eight consecutive six-hour fingerprint windows through 30 Dec 18:00 UTC, totaling 413 source-document rows (about 51.6 per scheduled window). The last Vercel batch receipt in the retained project log was 30 Dec 18:05:56 UTC: 61 records processed, 56 archived, 5 source failures/timeouts, more work remaining. The current time is before the next scheduled 00:00 UTC invocation (05:30 IST, plus schedule jitter). Do not call the protected cron route manually. The current one-hour aggregated runtime error query returned no error clusters; the 50-minute individual-log window contained no log records and is not used to infer a missed run.

Queue selection uses descending `listed_date` and then descending `created_at`. The three current top pending rows are:
1. Gazette No. 152 (Finance, 21 May 2025), whose official PDF returns 404.
2. Gazette No. 52 (Home Department, 20 March 2025), whose corrected `52_20250429.pdf` has already been verified HTTP 200 and has an existing SHA-256 identity.
3. Gazette No. 20 (Assembly, 17 February 2025), whose official PDF returns 404.

The fingerprint worker treats source unavailability as a per-record error, excludes that ID only for the current invocation and continues with later rows. Thus No. 152 should not block No. 52. The last batch predates the No. 52 URL correction (applied 30 Dec 18:33:21 UTC), so it is expected that the correction has not yet been fingerprint-linked. Re-audit after the 00:00 UTC schedule and only then adjust coverage.

Production deployment remains READY on main commit `bb8d81328260051e147b9f49cfe08f57ceed70a1`; GitHub main CI #960 passed all five gates. Smoke checks at 31 Dec 01:01 IST returned health 200, readiness 200 and 401 for both unauthenticated cron endpoints. No deployment was triggered for this operational review; no production data was modified.
