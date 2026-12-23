# Gazette Desk — Implementation Tracker

**Reconciled:** 23 December 2026  
**Repository:** https://github.com/leenusdarnal/sikkim-gazette-research-desk

This file is the repository-visible task register. Keep stable task IDs in use. A status is not upgraded without evidence for that exact task.

## Architecture decision — authoritative

The persistent archive indexes **Gazette metadata only**. It retains Gazette listing metadata, official PDF URL, SHA-256, file size and provenance relationships. It does not persist PDF binaries, extracted page text, OCR output or page-text search indexes.

The browser PDF reader may extract selectable text and run bounded, user-initiated OCR locally after a user opens a PDF. This does not create a persistent archive index.

The following earlier descriptions are superseded and must not be used as current scope:
- GD-203 does not mean persistent/server-side page-text storage. It is limited to browser-local PDF text extraction and page boundaries.
- GD-204/GD-205 cover browser-local, bounded OCR only; no OCR output is persisted.
- GD-206 is a browser-side comparison of portal listing metadata with PDF evidence.
- GD-307 is metadata-only Gazette archive search. Remove references to database full-text search, extracted page snippets or persistent page citations from its acceptance criteria.
- GD-402 highlighting applies only to supported metadata/UI text and the local PDF reader; it is not server-generated PDF-text snippet highlighting.

## Phase 0 — foundation and UX

| ID | Scope | Status |
|---|---|---|
| GD-001–GD-005 | Project foundation and baseline workflow | Done |
| GD-006 | Responsive layout, focus and touch-target verification | Needs Verification |
| GD-007 | URL filters, pagination and browser back/forward verification | Needs Verification |

## Phase 1 — official portal discovery

| ID | Scope | Status |
|---|---|---|
| GD-101–GD-110 | Portal parsing, validation, filters, pagination and fixture coverage | Done |
| GD-111 | Old Durbar Gazette source inventory, query behavior, document access and overlap assessment | In Progress — GET page/form verified; initial grid and sampled filters returned no records; source coverage and retrieval contract unresolved |

## Phase 2 — browser PDF research

| ID | Scope | Status |
|---|---|---|
| GD-201 | PDF preview foundation | Done |
| GD-202 | PDF reader and navigation verification | Needs Verification |
| GD-203 | Browser-local selectable text extraction and page boundaries | Needs Verification |
| GD-204 | Scanned-PDF detection and opt-in browser OCR | In Progress |
| GD-205 | Bounded browser OCR, cancellation and memory behavior | Needs Verification |
| GD-206 | Browser-side comparison of listing metadata with PDF evidence | In Progress |

## Phase 3 — metadata archive and ingestion

| ID | Scope | Status |
|---|---|---|
| GD-301 | Provider selection and provisioning | Done |
| GD-302 | Metadata-only schema | Done |
| GD-303 | Idempotent metadata backfill and incremental ingestion | In Progress — portal reports 12,015 listing rows / 1,202 pages; production archive remains at 3,290 rows and cursor page 334; final page 1202 and page 1203 empty verified (23 Dec) |
| GD-304 | Scheduled metadata ingestion | In Progress — twice-daily 02:00/14:00 UTC schedule deployed; first post-change metadata invocation is still pending as of 23 Dec 01:10 UTC |
| GD-305 | Canonical official URL and SHA-256 duplicate detection | Needs Verification |
| GD-306 | Storage/provider evaluation | Done |
| GD-307 | Metadata-only Gazette archive search and filters | In Progress |

## Phase 4 — research workflow

| ID | Scope | Status |
|---|---|---|
| GD-401 | Gazette detail page and source links | In Progress |
| GD-402 | Sorting, counts and supported UI highlighting | In Progress |
| GD-403 | Source citations | In Progress |
| GD-404 | Recent searches and local bookmarks | Needs Verification |
| GD-405 | Amendment/corrigendum relationships | In Progress |
| GD-406 | Private notes and synchronized saved research decision | Decision Needed |

## Phase 5 — security, accessibility and operations

| ID | Scope | Status |
|---|---|---|
| GD-501 | Provenance and source discrepancy warnings | In Progress |
| GD-502 | Security review | In Progress |
| GD-503 | WCAG 2.2 AA and assistive-technology verification | In Progress |
| GD-504 | Core Web Vitals, large-PDF and mobile performance | Not Started |
| GD-505 | Monitoring and scheduled-job verification | In Progress |
| GD-506 | Backup, retention, deletion and recovery evidence | In Progress |

## Phase 6 — release and acceptance

| ID | Scope | Status |
|---|---|---|
| GD-601 | Public/restricted archive access decision | Decision Needed |
| GD-602 | End-to-end acceptance | Not Started |
| GD-603 | Deployment, rollback and operations runbook | In Progress |
| GD-604 | Controlled pilot and production sign-off | Not Started |

## Phase 10 — archive integrity and documentation

| ID | Scope | Status |
|---|---|---|
| GD-1001 | Read-only archive audit CLI | Implemented; repository CI passed on main commit `7367bc5` |
| GD-1002 | Fingerprinting worker backfills missing primary-PDF relationships, continues after per-record failures and retries failures on a later schedule | In Progress — 1,013 primary-PDF record links across 988 SHA-256 identities; 2,277 of 3,290 records remain unlinked (23 Dec audit) |
| GD-1003 | SHA-256, official URL and file-size integrity checks | Implemented; 23 Dec production audit found 0 invalid document rows; main CI passed |
| GD-1004 | Duplicate URL/hash and orphan-document diagnostics | Implemented; 0 duplicate URL/hash groups and 0 orphan rows in 23 Dec audit; 25 shared SHA-256 identities reviewed |
| GD-1005 | Separate active lease from last-attempt time; compare-and-set run transitions and queued/stale diagnostics | In Progress — production snapshot confirms queued run has no active lease and retains `last_attempt_at`; active-claim transition still needs verification |
| GD-1006 | Regression tests for missing links, duplicate documents and incomplete ingestion | Implemented; main CI #731 passed on `7367bc5`; local suite previously recorded 239 discovered, 234 passed, 5 skipped |
| GD-1007 | Audit output, tracker and runbook reconciled to measured production state | Updated with 23 Dec read-only production snapshot and observed fingerprint activity |

## Operational evidence and caveats

The 23 December 2026 01:10 UTC read-only production snapshot recorded 3,290 Gazette records (all with official PDF URLs), 988 unique SHA-256 source-document rows, 1,013 primary-PDF relationships covering 1,013 distinct records and 2,277 records still missing a primary-PDF relationship. There were zero orphan documents, duplicate canonical URL groups, duplicate SHA-256 groups or invalid document metadata. Fingerprinting activity was observed in the 22 December 18:00 UTC hour (56 documents) and 23 December 00:00 UTC hour (65 documents), adding 121 source-document identities since the 22 December snapshot. The 188 fingerprints in the preceding 24 hours include the earlier 22 December 03:00 UTC batch of 67. The unfiltered official portal reports 12,015 listing rows, so the database/source ratio is nominally 27.4% by raw row count; it is not an exact completeness measure because portal rows can repeat Gazette numbers and archive identity/validation rules apply. These values are a dated snapshot, not a completion claim.

The latest ingestion ledger cursor is page 334, which the worker saves as the **next page to request**. Live unfiltered portal reads returned ten rows on pages 333, 334 and 335. Page 334 has repeated Gazette numbers (66, 69 and 70) with different titles/classifications and separate official PDF URLs; nine rows are dated 28 February–5 March 2020, while the database's minimum `listed_date` remains 12 March 2020. Page 335 contains additional February 2020 rows. Reconcile these entries by full identity (title, displayed date, department, classification and official PDF URL); never infer identity from Gazette number alone.

The portal reports `totalRecords=12015` on pages 334 and 1202. Page 1201 has ten rows, page 1202 has five rows, and page 1203 returns no records. This confirms page 1202 as the final modern-portal page (the last sampled row is dated 8 September 1975). There are 869 pages from the current cursor 334 through page 1202. At the maximum of 25 pages per invocation and two metadata invocations per day, at least 18 fully productive calendar days are required; the run budget, upstream latency and retryable failures may extend this. The source boundary is confirmed, but metadata backfill is not complete.

The official portal exposes a separate [Old Durbar Gazette Notification](https://www.sikkim.gov.in/mygovernment/olddurbargazettes) page. Its HTML was retrievable on 22 December 2026 and exposes a GET form with `SearchTerm`, `searchMonth` and `searchYear`; its year selector includes at least 1850–1863. The initial grid and sampled year/month requests (2024, 1975, 1850, January 2024, 1890, 1900, 1931, 1950 and 1974) returned “Oops! No Record found.” The collection must not be marked empty based on these responses; its successful query contract, result schema, pagination, document links and coverage remain unresolved.

The [Sikkim State Archives](https://culture.sikkim.gov.in/visitor/archives) separately describes physical Durbar-period secretariat holdings across 15 departments, with listed holdings from 1890 to 1974. Consultation is permission-based for bona fide research scholars. These physical records/registers are not proven downloadable Gazette PDFs and are not an automatic source for this crawler. Keep that distinction explicit in any future source integration.

The ingestion worker is bounded to up to 25 metadata pages per invocation; PDF fingerprinting is bounded to 100 documents per invocation. Both use a shared 50-second work budget. Vercel Schedules configuration: metadata ingestion twice daily (`0 2,14 * * *`, nominally 02:00 and 14:00 UTC); PDF fingerprinting every six hours (`0 */6 * * *`, nominally 00:00, 06:00, 12:00 and 18:00 UTC), with the Hobby plan's 15-minute jitter window. Both path targets explicitly use GET and retain the existing `CRON_SECRET` authorization check. Do not expose or manually handle `CRON_SECRET`.

The audit tool is read-only and does not invoke cron, write to Neon, alter a cursor, repair relationships or declare data complete. Warnings require operator interpretation. Backup/restore rehearsal, alert ownership, independent browser/device/accessibility/security review and the archive access decision remain release gates.

## Verified production refresh — 23 December 2026, 01:10 UTC

This refresh used read-only SELECT queries against the Vercel-linked Neon production branch. No cron route was invoked and no production rows were changed.

| Measure | Verified value |
|---|---:|
| Gazette metadata records | 3,290 |
| Records with official PDF URLs | 3,290 / 3,290 |
| Unique SHA-256 source-document rows | 988 |
| Primary-PDF relationship rows | 1,013 |
| Gazette records with primary-PDF relationships | 1,013 |
| Records missing a primary-PDF relationship | 2,277 |
| Orphan source-document rows | 0 |
| Duplicate canonical URL groups | 0 |
| Duplicate SHA-256 groups | 0 |
| Invalid SHA-256 / official URL / byte-size rows | 0 |

Of the 988 source-document identities, 963 are linked to one Gazette record and 25 are linked to two records each. Thirteen linked records retain a record-level official PDF URL that differs from the shared document's canonical URL; this is consistent with SHA-256 content deduplication, not by itself an integrity error.

The source-document table contains 988 rows, up from 867 in the 22 December baseline. The `fetched_at` distribution shows 56 documents in the 22 December 18:00 UTC hour and 65 in the 23 December 00:00 UTC hour. These two activity windows align with the deployed six-hour fingerprint schedule and account for 121 additional document identities. The 188 rows fetched in the preceding 24 hours also include 67 from the earlier 22 December 03:00 UTC batch. The database timestamps are evidence of fingerprinting activity, not a direct Vercel cron execution receipt; the Hobby runtime-log retention window did not provide a historical invocation log for those windows.

The metadata ingestion ledger remains queued at cursor page 334 (the next page to request), with 3,290 seen, 3,285 inserted, 5 updated and zero failed. Its last attempt remains 22 December 02:52:12 UTC; no newer metadata invocation was present in the ledger at the audit time. The next nominal twice-daily schedule is 23 December 02:00 UTC (07:30 IST). Do not mark metadata ingestion complete until the ledger advances and eventually records terminal completion at page 1202.

GD-1002 remains In Progress: 2,277 records still lack a primary-PDF relationship. Continue to distinguish unavailable upstream PDFs from worker failures and do not fabricate fingerprint rows.

## Status definitions

- **Done:** implementation and acceptance evidence are recorded.
- **In Progress:** implementation or operational work remains.
- **Needs Verification:** code may exist, but the specified real-world or automated evidence is incomplete.
- **Decision Needed:** requires an explicit product/owner decision.
- **Not Started:** no accepted implementation/evidence recorded.


## GD-1002 / GD-1005 / GD-1006 / GD-1007 — historical production baseline (9 December 2026)

The production snapshot was obtained through read-only Neon SQL queries. This was a direct database audit, not execution of `npm run audit:archive` from the Vercel sandbox.

| Measure | Verified value |
|---|---:|
| Gazette records | 80 |
| Records with official PDF URL | 80 / 80 |
| Source document fingerprints | 1 |
| Primary-PDF relationship links | 1 |
| Records missing a primary-PDF relationship | 79 |
| Orphan source documents | 0 |
| Duplicate canonical URL groups | 0 |
| Duplicate SHA-256 groups | 0 |
| Invalid SHA-256 / URL / file-size metadata | 0 |

Three official PDF URLs were sampled from a Vercel sandbox: Gazette numbers 363, 362 and 384 each returned HTTP 200 with `application/pdf`. This sample does not prove that all 80 PDFs are reachable. No production document or relationship rows were written during that read-only audit.

The latest ingestion row was `dcccbcfd-a297-4a90-95e1-b05fbc7c752b`: status `queued`, cursor page 9, 80 records seen and inserted, zero failed, and no finish timestamp. The progress helper intentionally returns `queued` when a bounded invocation hands off at its saved cursor. This state is consistent with a queued continuation, not proof by itself of a stuck worker. The previous schema retained a populated `started_at` after that handoff, conflating attempt history with an active lease. GD-1005 separates that history into `last_attempt_at` and clears the active lease for queued rows.

The additive migration `0004_ingestion_last_attempt_at.sql` has been applied to the production Neon branch. Verification confirmed the new column and that the queued run now has `last_attempt_at=2026-12-09T02:52:12.846Z` with `started_at=NULL`.

**Release condition:** GD-1002 is not complete at the data level until the deployed fingerprinting worker links all reachable official PDFs and a fresh read-only audit reports zero remaining missing links (with inaccessible upstream PDFs identified separately). GD-1005 still needs deployed run-state verification. GD-1006 still needs a passing GitHub Actions run; local tests alone do not complete CI acceptance.


## Verified production snapshot — 22 December 2026

This refresh used read-only SELECT queries against the Vercel-linked Neon production project. It did not invoke a cron route or write production data.

| Measure | 22 Dec 2026 |
|---|---:|
| Official portal unfiltered listing rows (`totalRecords`) | 12,015 |
| Official portal pages (ten per full page; five rows on final page) | 1,202 |
| Gazette metadata records | 3,290 |
| Records with official PDF URLs | 3,290 / 3,290 |
| Nominal DB/source listing-row ratio | 27.4% (not exact completeness) |
| Unique SHA-256 source-document rows | 867 |
| Records with a primary-PDF relationship | 887 |
| Primary-PDF relationship rows | 887 |
| Records still missing a primary-PDF relationship | 2,403 |
| Primary-PDF record coverage | 26.96% |
| Orphan source-document rows | 0 |
| Duplicate canonical URL groups | 0 |
| Duplicate SHA-256 groups | 0 |
| Invalid SHA-256 / official URL / byte-size rows | 0 |

The 20-document difference between source-document rows and record relationships is expected content-hash deduplication: 20 source-document identities are linked to two Gazette records each. Thirteen of those links have a record-level `source_pdf_url` different from the shared document row's `canonical_pdf_url`. The worker fetches each record's official URL and calculates its SHA-256 before reusing an existing row on a matching hash. Each Gazette record retains its own official PDF URL. This is not treated as an integrity error.

The latest ingestion ledger row is `dcccbcfd-a297-4a90-95e1-b05fbc7c752b`: `queued`, cursor page 334, 3,290 seen, 3,285 inserted, 5 updated and 0 failed. `last_attempt_at` is `2026-12-22T02:52:12.832Z`; `started_at` and `finished_at` are null, consistent with a queued continuation rather than an active lease. The most recent source-document fingerprint timestamp is `2026-12-22T03:52:55.484Z`; 67 documents were fingerprinted on 22 December.

The 53–69 fingerprints per day observed from 9–22 December were produced under the former daily 03:00 UTC schedule. Since the 22 December deployment, Vercel is configured to invoke fingerprinting every six hours (`0 */6 * * *`, nominally 00:00, 06:00, 12:00 and 18:00 UTC); the first execution under the new cadence has not yet been independently verified. Each invocation retains a 50-second work budget and maximum of 100 records. GD-1002 remains open until all reachable official PDF URLs have corresponding primary-PDF relationships and a fresh audit confirms the result. Unreachable official URLs must be reported separately.

Repository verification: PR #101 (ForgeKit workflow) and PR #100 (accessibility regression contracts) are merged. GitHub Actions CI run #731 passed on main commit `7367bc50895dac2929890b4f924a1a8f4d751d53`; the matching Vercel production deployment is READY. These confirm the deployed code baseline, not archive completeness or release acceptance.


## Main Gazette portal page-334 reconciliation — 22 December 2026

The ingestion progress helper saves `nextPage` as `cursor_page`; it does not save the page just completed. The latest run's cursor 334 therefore means the next invocation should request PageNo=334.

The official portal's live unfiltered page 334 returned ten rows. Nine rows show listed dates from 28 February through 5 March 2020; the remaining row is dated 12 March 2020. The production database currently has minimum `listed_date=2020-03-12` and zero rows earlier than that date. The earlier-dated portal entries are not yet represented under their displayed dates and require record-identity/date reconciliation. Do not create or overwrite rows using Gazette number alone: the page contains repeated Gazette numbers, and the archive key includes title, date, department, classification and PDF URL.

The parser's ten-row heuristic marks pages 334 and 335 as having another page. The official unfiltered portal confirms page 1202 as the final page: it contains five rows, and page 1203 returns no records. Once the scheduled ingestion continuation reaches page 1202, the short page should produce a terminal cursor state. Verify that through the production ledger; do not mark the corpus complete from source pagination alone.

The main portal navigation separately links to the [Old Durbar Gazette Notification](https://www.sikkim.gov.in/mygovernment/olddurbargazettes). Its HTML and GET form were retrievable, but the initial result grid and sampled year/month filters returned “No Record found”; this does not establish that the collection is empty. Keep it as a separate source-discovery task until a successful results page and official document URLs are verified. Do not conflate it with permission-based physical State Archives holdings.
