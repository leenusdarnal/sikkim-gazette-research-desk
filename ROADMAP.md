# Gazette Desk — Implementation Roadmap

**Baseline:** 31 December 2026  
**Platform:** SvelteKit 3, Svelte 5, TypeScript, Tailwind CSS v4, Vercel and Neon PostgreSQL.

This roadmap is sequence-driven. Status is evidence-based; a merged change, a green CI run, a READY deployment, a production data backfill and user acceptance are distinct milestones.

## Product objective

Provide a dependable research interface for discovering Sikkim Government Gazette records, opening the original official PDF, comparing source evidence and creating accurate citations.

**Source-of-truth rule:** the official Gazette PDF is the source document. Portal listing metadata is discovery metadata. If listing data and PDF evidence disagree, preserve both values and flag a potential discrepancy; do not silently rewrite records or infer legal effect.

## Approved archive architecture

The persistent index is **Gazette metadata only**. Store listing metadata, official PDF URL, SHA-256, file size and provenance relationships. Link directly to the official Government PDF.

Do not store PDF binaries, extracted page text, OCR output or a server-side full-text/page-snippet index. The in-browser reader extracts selectable text locally after a PDF is opened. Scanned-PDF OCR is outside approved product scope and must not be implemented or reintroduced.

Consequences for scope:
- Archive search covers Gazette number, title, department, classification and listed date.
- Archive search does not provide extracted-PDF-text search, server-generated page snippets or page-level search results.
- Page-level text search and metadata comparison belong to the open-document browser workflow only. Scanned-PDF OCR is outside approved product scope.
- Any prior roadmap/tracker wording that implies persistent PDF text indexing is superseded.

## Current implementation and evidence snapshot

## Current production progress — 31 December 2026, 01:01 IST

A read-only audit on the correct Neon production branch (`green-rain-40783204` / `br-still-firefly-bcnlwgae`) records 7,258 Gazette rows; 2,694 source-document identities; 2,778 primary-PDF relationships; and 4,480 unlinked records (38.28% coverage). All records have official PDF URLs. Integrity checks found zero orphan source documents, duplicate canonical URL groups, duplicate SHA-256 groups or invalid document metadata. There are 120 repeated record-level PDF URL groups across 273 records; 180 records within those groups remain unlinked.

**A useful queue finding:** 19 unlinked Gazette records already have an exact matching canonical URL in `source_documents` and are linked to another record through the same URL. The No. 52 correction is one of these. It is currently second in the fingerprint queue, after the known 404 No. 152 record; the worker's per-record source-error handling should allow it to continue to No. 52 on the next scheduled pass.

The last scheduled fingerprint event was at 18:05:56 UTC on 30 December: 61 processed, 56 archived, 5 failed (4 source-unavailable, 1 timeout), more work remained. Database fetch timestamps show activity in all eight six-hour windows from 29 Dec 00:00 UTC through 30 Dec 18:00 UTC: 413 source-document rows total, averaging about 51.6 per window. The next scheduled fingerprint invocation is 31 Dec 00:00 UTC (05:30 IST, subject to Vercel jitter).

The latest metadata ingestion ledger row remains queued at cursor 734 (next page), with 7,258 seen, 7,227 inserted, 31 updated and zero failed; no active lease; last attempt 30 Dec 14:12:24 UTC. The next scheduled metadata invocation is 31 Dec 02:00 UTC (07:30 IST, subject to Vercel jitter). A queued row with no active lease is a continuation awaiting the schedule, not a stuck running worker.

Production main is `bb8d81328260051e147b9f49cfe08f57ceed70a1` (PR #147); CI #960 passed all five gates; Vercel deployment `dpl_GLUCPgV5XHs6F2KQDtgpfs3xU63M` is READY on the production alias. Public `/api/health` and `/api/ready` checks return 200; both unauthenticated cron routes return 401. These checks do not establish archive completeness.


## Historical production progress — 30 December 2026, 18:06 UTC

A fresh read-only Neon audit after the latest scheduled PDF fingerprint batch records 7,258 Gazette metadata rows (all with official PDF URLs), 2,694 source-document identities and 2,778 primary-PDF relationships covering 2,778 records. **4,480 records remain unlinked; coverage is 38.28%.** There are zero orphan documents, duplicate canonical URL groups, duplicate SHA-256 groups or invalid document metadata rows. There are 119 repeated record-level PDF URL groups across 271 records, 179 of which remain unlinked.

Vercel recorded a scheduled production fingerprinting batch at 18:05:56 UTC: 61 records processed, 56 archived, 5 failed (4 source-unavailable, 1 timeout), more records remain, and the worker reached its 50-second budget. This is verified worker activity; it is not a completion signal.

Coverage by year: 2026 327/327; 2025 463/466; 2024 565/565; 2023 517/518; 2022 561/561; 2021 345/426. The 2020–2013 cohorts currently have no primary-PDF links. Bounded live probes show a mixed queue: four unlinked 2025/2023 source URLs and a repeated 2019 URL returned 404, while several sampled 2021 URLs and a 2020 URL returned valid PDFs, including through the production PDF proxy. Continue the scheduled worker; do not classify all older files as unavailable or manually create links.

The separate metadata ingestion run remains queued at cursor 734 (next page), with 7,258 records seen, 7,227 inserted, 31 updated, zero failed and no active lease. Its last attempt was 30 December 2026 14:12 UTC. Historical portal reconciliation and terminal-page confirmation remain outstanding.


The indexed archive is deployed and connected to Neon. Earlier production smoke evidence recorded HTTP 200 for the homepage, `/archive`, `/api/health` and `/api/ready`, and HTTP 401 for unauthenticated cron access. These checks establish route availability, readiness and auth gating—not corpus completeness.

The 23 December 2026 01:10 UTC read-only production audit, compared with the 22 December portal review, recorded:
- The unfiltered official portal reports `totalRecords=12015` listing rows.
- Page 1201 has 10 rows, page 1202 has 5 rows, and page 1203 returns no records. The modern portal's final page is confirmed as 1202; the last sampled entry is dated 8 September 1975.
- The production database has 3,290 Gazette metadata records, all with official PDF URLs; its current `listed_date` range is 12 March 2020–27 November 2026.
- 988 unique SHA-256 source-document rows, up from 867 on 22 December.
- 1,013 primary-PDF relationship rows covering 1,013 Gazette records; 2,277 records remain unlinked (30.79% linked coverage).
- Zero orphan documents, duplicate canonical URL groups, duplicate SHA-256 groups or invalid document metadata.
- Latest ingestion ledger cursor page 334 (the next page to request), 3,290 records seen, 3,285 inserted, 5 updated and zero failures. The run remains queued with no active lease and `last_attempt_at` set to 22 December 2026.
- Fingerprinting activity: 56 documents in the 22 December 18:00 UTC hour and 65 in the 23 December 00:00 UTC hour. These timestamp buckets align with the deployed six-hour schedule; they are database evidence, not a direct Vercel cron receipt.

The database-to-source comparison is 3,290 / 12,015 = **27.4% by raw row count**. This is a nominal comparison, not an exact completeness measure: portal rows can repeat Gazette numbers, while the archive applies its own identity and URL-validation rules.

Twenty-five source-document identities are linked to two Gazette records each because the repository deduplicates by SHA-256. Thirteen of those relationships have a record-level official URL that differs from the single canonical URL stored on the shared content identity; each Gazette record still retains its own official PDF URL. This is expected for content-identical PDFs and is not an invalid-metadata finding.

**Historical-ingestion evidence:** the ingestion ledger's `cursor_page` is the *next page to request*, not the last page completed. The latest saved cursor is page 334 in the 23 December historical observation; the current production cursor is page 734. The unfiltered official portal returned ten rows on pages 333, 334 and 335. Page 334 contains repeated Gazette numbers (66, 69 and 70) with different titles/classifications and separate official PDF URLs; nine of its rows are dated 28 February–5 March 2020, earlier than the database's oldest `listed_date` of 12 March 2020. Page 335 also contains further February 2020 entries. These rows must be reconciled using full listing identity, never Gazette number alone.

The unfiltered portal HTML reports `totalRecords=12015` on pages 334 and 1202. Page 1201 has ten rows, page 1202 has five, and page 1203 returns no records. This confirms page 1202 as the final page. There are 469 pages from cursor 734 through page 1202 in the current production snapshot. At the configured maximum of 25 pages per invocation and two metadata invocations per day, at least 18 fully productive calendar days are required; upstream latency, the 50-second budget and retries can extend the duration. Once the run reaches page 1202 and completes, a later scheduled invocation starts a fresh scan from page 1. The final-page boundary is confirmed, but production ingestion still needs to advance through the remaining pages and record terminal ledger status.

The Government portal links to a separate official Old Durbar Gazette Notification page. Its HTML was retrievable on 22 December 2026 and exposes a GET form with `SearchTerm`, `searchMonth` and `searchYear`; the year selector includes at least 1850–1863. The initial grid and sampled year/month requests (2024, 1975, 1850, January 2024, 1890, 1900, 1931, 1950 and 1974) returned “Oops! No Record found.” This is an observation of the page response, not proof that the historical collection is empty. The page's result schema, successful query format, pagination, document links and coverage remain unverified.

The official Sikkim State Archives page separately describes physical Durbar-period secretariat holdings across 15 departments, with listed holdings spanning dates such as 1890–1974. It says consultation of records is permission-based for bona fide research scholars. These physical register/record holdings are not verified as downloadable Gazette PDFs and must not be treated as an automatic input to the web crawler. GD-111 tracks this source inventory separately from the main Gazette portal backfill.

Treat these as dated evidence, not a current live guarantee. Historical ingestion and PDF fingerprint coverage remain incomplete until independently reconciled. No authenticated cron should be manually invoked as part of a read-only audit.

The ingestion worker is bounded to up to 25 metadata pages per invocation; PDF fingerprinting is bounded to 100 records per invocation. Both use a shared 50-second work budget under a 60-second function limit, and actual throughput varies. Vercel Schedules configuration: metadata ingestion twice daily (`0 2,14 * * *`, nominally 02:00 and 14:00 UTC); PDF fingerprinting every six hours (`0 */6 * * *`, nominally 00:00, 06:00, 12:00 and 18:00 UTC). On the Hobby plan, scheduled execution has a 15-minute jitter window. The path targets explicitly use GET and continue to require `CRON_SECRET`.

PR #101 (ForgeKit engineering workflow), PR #100 (accessibility regression contracts) and batches through PR #110 are merged. GitHub Actions CI #756 passed on main commit `e73406a94b730735d6dbca25b013fe9a65264625`, and the matching Vercel production deployment is READY. The live `/api/health` and `/api/ready` endpoints returned HTTP 200; unauthenticated `/api/cron/ingest` returned HTTP 401. This does not mean the archive is complete or accepted.


### Production refresh — 23 December 2026, 01:10 UTC

A read-only Neon audit found 988 source-document rows, 1,013 primary-PDF relationships and 2,277 Gazette records still missing a primary-PDF relationship. Of the 988 document identities, 963 link to one record and 25 link to two records each; 13 linked record URLs differ from the shared canonical document URL due to content deduplication. Orphan, duplicate URL, duplicate hash and invalid-document counts remain zero.

The fingerprint timestamp buckets show 56 documents in the 22 December 18:00 UTC hour and 65 in the 23 December 00:00 UTC hour. This is consistent with the six-hour schedule and represents 121 new document identities since the previous audit. It is database evidence of fingerprinting activity, not a direct Vercel schedule receipt. The 188 rows fetched in the preceding 24 hours include the earlier 67-document 22 December 03:00 UTC batch.

The metadata ingestion ledger has not advanced: it remains queued at cursor 334, last attempted 22 December 02:52:12 UTC. The next nominal metadata schedule is 23 December 02:00 UTC (07:30 IST). The backfill remains the primary outstanding data-completeness task.

## Official source coverage — current discovery status

The main modern Gazette listing and Old Durbar Gazette Notification are separate Government portal routes. The Old Durbar page is reachable and exposes a GET search form, but no result records were returned by the initial grid or the sampled filters documented above. Treat this source as **discovered but not yet ingestible** until a successful result page, record identity, pagination and official document links can be verified.

The Culture Department's Sikkim State Archives describes physical Durbar-period secretariat holdings across 15 departments and permission-based consultation. These are not a verified downloadable Gazette dataset; do not widen automated ingestion to physical archival holdings without an authorised digital source and applicable permission.

## Phase 10 — Archive data integrity and documentation reconciliation

Objective: make archive health observable without changing production data or exposing credentials.

| Task | Scope | Acceptance |
|---|---|---|
| GD-1001 | Read-only archive audit CLI | Uses `DATABASE_URL`; SELECT-only; readable and JSON output; no credential output |
| GD-1002 | Missing primary-PDF relationship report | Reports count and bounded sample without treating incomplete backfill as corruption |
| GD-1003 | Fingerprint integrity checks | Detects malformed SHA-256, non-official PDF URL and null/negative file size |
| GD-1004 | Duplicate and orphan diagnostics | Reports repeated canonical URLs/hashes and unlinked source documents for review |
| GD-1005 | Ingestion ledger diagnostics | Reports latest status, cursor and counters; does not infer a stuck lease from status alone |
| GD-1006 | Regression tests | Tests clean, incomplete, duplicate, orphan, invalid and baseline-difference cases without DB credentials |
| GD-1007 | Documentation reconciliation | README, roadmap, tracker and runbook consistently describe metadata-only scope and current worker limits |

Missing PDF relationships, duplicates, orphan rows and active ingestion states are warnings requiring interpretation. Invalid document metadata is an integrity error. An optional record-count baseline is explicitly supplied by the operator and is never treated as a timeless authoritative total.

## Remaining release gates

1. Finish the modern Gazette portal backfill from cursor page 734 through the confirmed final page 1202; verify terminal ledger status, reconcile the 12,015 listing rows against archive identities, and preserve source discrepancies. Continue GD-111 separately; do not ingest Old Durbar until its result contract and official document links are verified.
2. Verify the twice-daily metadata ingestion schedule on its next run, then confirm cursor progression, retry behavior, idempotency and terminal status. Fingerprinting activity has been observed in two post-deployment time windows; continue to monitor coverage.
3. Measure fingerprint coverage and investigate missing/invalid source relationships.
4. Complete real-browser, physical Android/iOS, keyboard, screen-reader and WCAG 2.2 AA verification.
5. Verify the same-origin CSP and locally bundled PDF.js worker. Scanned-PDF OCR is outside approved product scope and is not a release gate.
6. Complete independent security review, including PDF URL/redirect handling and browser-side rendering.
7. Approve backup retention, RPO/RTO, independent backup destination and a successful isolated restore rehearsal.
8. Assign monitoring/alert owners and response procedures; review Neon/Vercel usage and cost.
9. Decide whether archive/detail routes should remain restricted from indexing or become publicly discoverable.
10. Complete end-to-end acceptance and production sign-off.

## Status discipline

- **Implemented** means code exists in the repository.
- **CI verified** means the relevant GitHub Actions checks passed for the exact commit.
- **Deployed** means Vercel reports the corresponding production deployment READY.
- **Data complete** requires source reconciliation and terminal ingestion evidence.
- **Accepted** requires documented product/operational QA. Do not collapse these states into one.


## Updated release gates — 30 December 2026

- PR #140 fixed the PDF.js canvas render race; PR CI #934 and main CI #935 passed, the corresponding Vercel deployment is READY, and post-deployment Gazette No. 384 functional QA verified first render, metadata comparison, zoom, close and Escape.
- PR #141 reconciled the main tracker and runbook to the 30 December snapshot. This update refreshes the production archive evidence after the 18:05 UTC fingerprint batch.
- Archive completeness remains open: 4,480 records are without primary-PDF relationships. The scheduled worker is progressing; latest invocation archived 56 records from 61 attempts and reported more work remains.
- Do not manually invoke cron, repair relationships speculatively, or classify the full historical corpus from a small URL sample.
- Keep mobile viewport acceptance, full keyboard/screen-reader/contrast acceptance, independent security review, scheduled metadata ingestion progression, backup/restore rehearsal and formal product sign-off open.


## Source-link investigation — 30 December 2026

A bounded official-source review found one high-confidence correction candidate and two unresolved dead links:

- **Gazette No. 52 / Home Department / 20 March 2025 / No. 26/HOME/2025:** old URL `52_20260805.pdf` returned 404. After verifying the official alternative `52_20250429.pdf` against the PDF heading, Gazette number, date, department and notification reference, one guarded update corrected record `63d95486-0780-4f17-a213-e53bc5fa4827` at 18:33:21 UTC. The SHA-256 document identity already exists and is linked to a sibling duplicate, but the corrected record still awaits its own primary-PDF relationship from the next scheduled worker run. No relationship rows were manually inserted.
- **Gazette No. 152 / Finance Department / 21 May 2025 / Sikkim GST Act:** exact official listing continues to expose `152_20250802.pdf`, which returns 404 directly and 502 through the production proxy. No exact alternative was verified.
- **Gazette No. 20 / Sikkim Legislative Assembly / 17 February 2025 / No. 713/COM/SLAS:** exact official listing continues to expose `20_20250328.pdf`, which returns 404 directly and 502 through the production proxy. No exact alternative was verified.

Do not match or replace source PDFs by Gazette number alone. Match title, department, publication date and notification number; preserve the unresolved duplicate No. 52 portal entry as a source discrepancy. The No. 52 source URL is corrected; Nos. 152 and 20 remain unmodified. Verify the No. 52 relationship after the next scheduled worker run. The archive link coverage remains 38.28% in the last full audit; live URL probes do not alter that count.


## Operational follow-through — 31 December 2026

- Verify the next six-hour fingerprint run after the corrected Gazette No. 52 URL update. Its current queue position is second; the top record's 404 should be isolated by the worker's per-record error handling.
- Confirm the corrected target row acquires a primary-PDF relationship before updating linked/missing counts.
- Verify cursor advancement for the 02:00 UTC metadata ingestion schedule; do not manually invoke either protected cron route.
- Preserve the source-unavailable dispositions for Gazette Nos. 152 and 20 pending official re-publication or corrected URLs.
- Keep mobile UI unchanged and preserve the current accepted header and Report a Problem button.
