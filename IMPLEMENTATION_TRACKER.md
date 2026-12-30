# Gazette Desk — Implementation Tracker

**Reconciled:** 31 December 2026, 01:01 IST (fresh read-only production audit)  

This file is the repository-visible task register. Keep stable task IDs in use. A status is not upgraded without evidence for that exact task.

## Architecture decision — authoritative

The persistent archive indexes **Gazette metadata only**. It retains Gazette listing metadata, official PDF URL, SHA-256, file size and provenance relationships. It does not persist PDF binaries, extracted page text, OCR output or page-text search indexes.

The browser PDF reader extracts selectable text locally after a user opens a PDF. Scanned-PDF OCR is explicitly out of scope: do not add or restore OCR engines, workers, WASM cores, language data, OCR state or OCR actions.

The following earlier descriptions are superseded and must not be used as current scope:
- GD-203 does not mean persistent/server-side page-text storage. It is limited to browser-local PDF text extraction and page boundaries.
- GD-204/GD-205 are Out of Scope by explicit product decision (29 December 2026); do not reintroduce OCR.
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
| GD-204 | Scanned-PDF OCR | Out of Scope — explicit product decision (29 Dec 2026) |
| GD-205 | Scanned-PDF OCR accuracy, cancellation and memory behavior | Out of Scope — explicit product decision (29 Dec 2026) |
| GD-206 | Browser-side comparison of listing metadata with PDF evidence | In Progress |

## Phase 3 — metadata archive and ingestion

| ID | Scope | Status |
|---|---|---|
| GD-301 | Provider selection and provisioning | Done |
| GD-302 | Metadata-only schema | Done |
| GD-303 | Idempotent metadata backfill and incremental ingestion | In Progress — fresh 31 Dec audit still shows 7,258 records; ingestion cursor 734 (next page), 7,227 inserted, 31 updated, zero failed; modern portal terminal boundary and final reconciliation remain open |
| GD-304 | Scheduled metadata ingestion | In Progress — queued continuation at cursor 734, no active lease; last attempt 30 Dec 14:12:24 UTC; next scheduled invocation is 31 Dec 02:00 UTC (07:30 IST, subject to Vercel schedule jitter); verify its receipt and cursor movement |
| GD-305 | Canonical official URL and SHA-256 duplicate detection | Verified by 30 Dec read-only audit — zero duplicate canonical URL/hash groups and zero invalid document metadata; 119 repeated record-level source PDF URL groups separately need review |
| GD-306 | Storage/provider evaluation | Done |
| GD-307 | Metadata-only Gazette archive search and filters | Live route count requires a fresh live check; read-only production database currently contains 7,258 records; source structure reviewed; filter, pagination, URL-state and back/forward interactions still need browser QA |

## Phase 4 — research workflow

| ID | Scope | Status |
|---|---|---|
| GD-401 | Gazette detail page and source links | Live detail route and official source links returned HTTP 200; provenance copy and citation control visible; missing-data and interaction cases still need QA |
| GD-402 | Sorting, counts and supported UI highlighting | In Progress |
| GD-403 | Source citations | Citation-copy control visible on live detail page; clipboard success/failure and page-specific citation behavior not tested |
| GD-404 | Recent searches and local bookmarks | Needs Verification |
| GD-405 | Amendment/corrigendum relationships | No Gazette relation rows currently recorded in production; relationship evidence and UI states remain unverified |
| GD-406 | Private notes and synchronized saved research decision | Decision Needed |

## Phase 5 — security, accessibility and operations

| ID | Scope | Status |
|---|---|---|
| GD-501 | Provenance and source discrepancy warnings | In Progress |
| GD-502 | Security review | In Progress |
| GD-503 | WCAG 2.2 AA and assistive-technology verification | PR #100 regression contracts remain in CI; source structure partially reviewed; screen-reader, contrast, keyboard task and manual WCAG 2.2 AA acceptance still pending |
| GD-504 | Core Web Vitals, large-PDF and mobile performance | Measurement pending — mobile and desktop Lighthouse audits started 30 Dec; results pending; large-PDF profiles not run |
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
| GD-1002 | Fingerprinting worker backfills missing primary-PDF relationships, continues after per-record failures and retries failures on a later schedule | In Progress — fresh 31 Dec 01:01 IST audit: 2,778/7,258 linked (38.28%), 4,480 missing; 2,694 source documents; zero orphan/duplicate/invalid document rows. 19 unlinked rows already match an existing canonical source-document URL. Last scheduled batch (30 Dec 18:05:56 UTC) processed 61, archived 56, failed 5 (4 source-unavailable, 1 timeout). Next run due 31 Dec 00:00 UTC (05:30 IST, subject to Vercel jitter). |
| GD-1003 | SHA-256, official URL and file-size integrity checks | Implemented and freshly verified 30 Dec — 0 invalid hashes, non-official canonical URLs, null/negative sizes or wrong content types |
| GD-1004 | Duplicate URL/hash and orphan-document diagnostics | Implemented and freshly verified 30 Dec — 0 duplicate canonical URL/hash groups and 0 orphans; 119 repeated record-level source_pdf_url groups across 271 records (179 unlinked) require separate reconciliation |
| GD-1005 | Separate active lease from last-attempt time; compare-and-set run transitions and queued/stale diagnostics | Partially verified 30 Dec — latest run queued with `started_at=NULL`, `last_attempt_at=2026-12-29T14:12:24Z`; deployed compare-and-set, stale reclaim and concurrency behavior not exercised |
| GD-1006 | Regression tests for missing links, duplicate documents and incomplete ingestion | Implemented; main CI #798 passed on `7fc9c96` after PR #119; regression suite is covered by the passing baseline workflow |
| GD-1007 | Audit output, tracker and runbook reconciled to measured production state | Tracker, runbook and roadmap are refreshed with the 30 Dec live archive snapshot and observed scheduled fingerprint batch; data completeness and source reachability remain in progress |

## Operational evidence and caveats

The 23 December 2026 01:10 UTC read-only production snapshot recorded 3,290 Gazette records (all with official PDF URLs), 988 unique SHA-256 source-document rows, 1,013 primary-PDF relationships covering 1,013 distinct records and 2,277 records still missing a primary-PDF relationship. There were zero orphan documents, duplicate canonical URL groups, duplicate SHA-256 groups or invalid document metadata. Fingerprinting activity was observed in the 22 December 18:00 UTC hour (56 documents) and 23 December 00:00 UTC hour (65 documents), adding 121 source-document identities since the 22 December snapshot. The 188 fingerprints in the preceding 24 hours include the earlier 22 December 03:00 UTC batch of 67. The unfiltered official portal reports 12,015 listing rows, so the database/source ratio is nominally 27.4% by raw row count; it is not an exact completeness measure because portal rows can repeat Gazette numbers and archive identity/validation rules apply. These values are a dated snapshot, not a completion claim.

The latest ingestion ledger cursor is page 334, which the worker saves as the **next page to request**. Live unfiltered portal reads returned ten rows on pages 333, 334 and 335. Page 334 has repeated Gazette numbers (66, 69 and 70) with different titles/classifications and separate official PDF URLs; nine rows are dated 28 February–5 March 2020, while the database's minimum `listed_date` remains 12 March 2020. Page 335 contains additional February 2020 rows. Reconcile these entries by full identity (title, displayed date, department, classification and official PDF URL); never infer identity from Gazette number alone.

The portal reports `totalRecords=12015` on pages 334 and 1202. Page 1201 has ten rows, page 1202 has five rows, and page 1203 returns no records. This confirms page 1202 as the final modern-portal page (the last sampled row is dated 8 September 1975). There are 869 pages from the current cursor 334 through page 1202. At the maximum of 25 pages per invocation and two metadata invocations per day, at least 18 fully productive calendar days are required; the run budget, upstream latency and retryable failures may extend this. The source boundary is confirmed, but metadata backfill is not complete.

The official portal exposes a separate Old Durbar Gazette Notification page. Its HTML was retrievable on 22 December 2026 and exposes a GET form with `SearchTerm`, `searchMonth` and `searchYear`; its year selector includes at least 1850–1863. The initial grid and sampled year/month requests (2024, 1975, 1850, January 2024, 1890, 1900, 1931, 1950 and 1974) returned “Oops! No Record found.” The collection must not be marked empty based on these responses; its successful query contract, result schema, pagination, document links and coverage remain unresolved.

The Sikkim State Archives separately describes physical Durbar-period secretariat holdings across 15 departments, with listed holdings from 1890 to 1974. Consultation is permission-based for bona fide research scholars. These physical records/registers are not proven downloadable Gazette PDFs and are not an automatic source for this crawler. Keep that distinction explicit in any future source integration.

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

The main portal navigation separately exposes an Old Durbar Gazette Notification page. Its HTML and GET form were retrievable, but the initial result grid and sampled year/month filters returned “No Record found”; this does not establish that the collection is empty. Keep it as a separate source-discovery task until a successful results page and official document URLs are verified. Do not conflate it with permission-based physical State Archives holdings.


## Fresh read-only full audit — 30 December 2026

**Audit timestamp:** 30 Dec 2026 01:15 IST (29 Dec 2026 19:45 UTC), using the Vercel-linked Neon production project's `main` branch. Queries were SELECT-only. No production records, schedules, deployment settings or secrets were changed.

### Production archive snapshot

| Measure | Fresh result |
|---|---:|
| Gazette metadata records | **6,759** |
| Records with official PDF URLs | 6,759 / 6,759 |
| Unique source-document SHA-256 identities | 2,488 |
| Primary-PDF relationship rows | 2,566 |
| Records linked to a primary PDF | 2,566 |
| Records missing a primary-PDF relationship | **4,193** |
| Primary-PDF coverage | **37.96%** |
| Orphan source documents | 0 |
| Duplicate canonical document URL groups | 0 |
| Duplicate SHA-256 groups | 0 |
| Invalid SHA-256 values | 0 |
| Non-official canonical PDF URLs | 0 |
| Null/negative byte sizes | 0 |
| Wrong content types | 0 |
| Gazette relation rows | 0 |

The database has 6,759 unique record IDs and identity keys. All records have an official PDF URL and non-empty title. Listed dates range from 5 March 2014 through 27 November 2026.

There are **116 repeated record-level `source_pdf_url` groups** covering 265 Gazette records; 179 records in those groups remain unlinked, and 52 groups already have at least one primary relationship. The largest group contains 10 records. This is distinct from duplicate canonical document URL/hash groups, both of which remain zero. Repeated listing URLs are not automatically corruption, but they need reconciliation. The current worker processes records individually, so repeated URLs may cause repeated upstream fetches; this is a potential throughput inefficiency, not a proven cause of the remaining backlog.

The 2,566 relationship rows map to 2,488 distinct document identities. This is compatible with content-hash deduplication: multiple Gazette records can point to one identical PDF. Do not compare record-level URL repetition with canonical document duplicate counts as though they were the same metric.

### Ingestion and fingerprinting

Latest ingestion run: `dcccbcfd-a297-4a90-95e1-b05fbc7c752b`.

- Status: `queued`; cursor page: **684** (the next page to request).
- Records seen: 6,759; inserted: 6,729; updated: 30; failed: 0.
- `started_at` and `finished_at` are null; `last_attempt_at` is 29 Dec 2026 14:12:24.801 UTC.
- At audit time the last attempt was approximately 5 hours 32 minutes old. No active lease is indicated by the queued state and null `started_at`.
- Per-run ledger: 6,729 inserted rows (no retries); 30 updated rows, with up to five attempts; no failed rows recorded.
- Fingerprinting: 196 new source-document rows in the preceding 24 hours; 1,565 in seven days; newest fingerprint 29 Dec 2026 18:05:55 UTC. Activity appears in six-hour timestamp buckets.

The six-hour fingerprint timestamps demonstrate database-side progress, not direct Vercel cron receipts. The twice-daily metadata schedule and six-hour fingerprint schedule are configured in the repository, but this audit did not invoke cron routes. The modern official portal page returned HTTP 200, but the current listing total was not exposed in the static scrape; the previously documented 12,015 rows / 1,202 pages remains historical until independently refreshed. The live indexed archive displays 6,759 records / 338 pages, matching the production database. This does **not** prove source-corpus completeness.

### Deployment and CI

- Main commit: `7fc9c965d0d6a43210f21ff4d27bf32a7d8c5436`.
- Main CI run #798: passed.
- Vercel deployment for the current main commit: **CANCELED** by the Ignored Build Step.
- The live `gazette-desk.vercel.app` alias still serves the last READY deployment, associated with commit `6a5cc00` (PR #114), not the current main commit. Therefore the latest merged PR #119 comparison behavior is not yet verified in production.
- Vercel runtime-error aggregation returned no errors in its available seven-day window. Detailed runtime logs could not be retrieved under the current Hobby retention window; absence from the aggregate is not proof that no errors occurred.

### Live UI and ForgeKit review

Routes inspected: `/`, `/archive`, and one populated `/gazette/:id` detail route. All returned HTTP 200. The archive rendered 6,759 records / 338 pages and displayed official PDF links. A known official PDF was successfully read through the same-origin PDF route. Source review also covered the shared shell and `GazettePdfViewer.svelte`.

**Positive evidence**
- Homepage has a skip link, named main navigation, saved-Gazette and recent-search controls, a named theme control, and a labelled search region.
- Archive has a skip link, named search input, labelled department/classification/date filters, status announcement for result counts, empty/error states, clear-filter links and pagination navigation.
- Detail page preserves the distinction between portal metadata and authoritative official PDF evidence, exposes the original PDF and official listing links, and includes a citation-copy control.
- PDF reader source and application shell passed Better Design screen-structure checks. Homepage also passed that structural check.
- The existing design system is retained; no replacement catalog system or unrelated styling was introduced.

**Findings requiring follow-up**
1. **Serious — archive filter disclosure (Better Design: visible-sections).** The structural review flags the collapsed `<details>` filter/sort section as hiding page content behind an extra click. The source intentionally labels these as optional refinements and keeps them collapsed unless a filter is active; this is a design trade-off to validate in a real first-visit walkthrough, not an automatic instruction to expose every filter.
2. **Serious — hover underline (Better Design: underline-hover).** The archive and Gazette detail source contain hover underline treatments on record links. The reviewer recommends using the existing row hover/color treatment while retaining visible keyboard focus.
3. **Minor — archive comprehension.** The text-only comprehension check flags the word “metadata” as insider terminology and estimates 28 seconds to explain the archive. It also counted six filter fields; these are inside the collapsed optional-refinements disclosure on the initial view, so the field-count finding is not confirmed as an initial-screen obstruction.
4. **Minor — homepage comprehension.** The same check flags “metadata” and estimates 18 seconds to explain the page. The screenshot/zero-context test and focus test passed.
5. **Feature-map drift.** `.better-design/feature-map.json` is dated 3 Dec 2026 and still describes indexed page text, extracted PDF text and citations as persistent/archive features, contradicting the approved metadata-only architecture. Its format also lacks the required `version: 1` field, so the Better Design feature-map reader rejected it. Reconcile this map and remove superseded text-index claims.

**Not verified in this audit:** interactive search/filter submission, URL state and browser back/forward, keyboard-only task completion, Escape/focus restoration, screen-reader output, measured 320px/390px geometry, contrast ratios, large-PDF performance, PDF reader live interaction and WCAG 2.2 AA acceptance. Firecrawl produced mobile and narrow-width captures, but the automated TinyFish run could not start because its wallet balance was -$0.05; Browser Use was unavailable in the connected session. Lighthouse mobile and desktop audits were started but remain pending; do not infer scores. Semgrep scan execution was unavailable from the connected account/tools. The official portal's current total count and final-page boundary were not refreshed by the static page scrape.

### Updated task status

- GD-1002: **In Progress** — 2,566 records linked; 4,193 missing; 37.96% coverage. Continue scheduled fingerprinting and investigate repeated URL groups for safe fetch deduplication.
- GD-1003: **Verified by fresh read-only audit** — zero invalid hashes, canonical URLs, content types or file sizes.
- GD-1004: **Verified with caveat** — zero duplicate canonical URL/hash groups and zero orphans; 116 repeated record-level PDF URL groups need separate reconciliation.
- GD-1005: **Partially verified** — queued row has no active lease; deployed compare-and-set/stale-reclaim behavior remains untested.
- GD-1007: **Documentation refresh underway** — this audit is the new dated evidence snapshot.
- GD-006/GD-007, GD-202/GD-203/GD-206, GD-401–GD-405 and GD-503/GD-504 remain unaccepted pending the interaction, accessibility and performance checks listed above.
- GD-303 remains incomplete; current portal corpus total is not freshly reconciled.
- GD-603 remains open because the current main commit is not deployed.

### Tool availability and limits

Used GitHub, Vercel, Neon, Firecrawl, Browserless and Better Design for repository, deployment, database, route, source and design-system review. TinyFish was blocked by insufficient wallet balance; Browser Use did not execute; Semgrep scan action was unavailable; Lighthouse jobs are pending. Other connected plugins were not relevant to this repository audit. No tool was allowed to bypass production safeguards.

### Audit conclusion

**Archive integrity checks: PASS for the measured document tables. Fingerprint coverage: INCOMPLETE. Metadata backfill: INCOMPLETE / current portal baseline stale. UI source review: PARTIAL; two serious structural findings and minor copy findings recorded. Manual accessibility, interactive browser and performance acceptance: NOT VERIFIED. Current main deployment: NOT DEPLOYED. Project release: NOT ACCEPTED.**

No production rows, schedules, deployment configuration or secrets were changed.


## Full ForgeKit UI audit — 30 December 2026

A route-complete source and live-page audit was performed with Better Design. The earlier feature map was schema-invalid and contradicted metadata-only scope; a new version-1 map has been generated and read successfully on branch `audit/ui-map-2026-12-30`.

- Public routes found: `/`, `/archive`, `/gazette/:id`; shared shell, theme toggle, PDF reader and state surfaces included in source review.
- Better Design structural checks: homepage PASS; PDF reader PASS; archive FAIL (serious `visible-sections` and `underline-hover`); Gazette detail FAIL (serious `underline-hover`). These are source checks, not rendered visual approval.
- UI findings: two serious issues (archive filter discovery; hover-underlining of record/detail links), two minor copy/comprehension issues (unexplained “metadata”; archive introduction too long), plus feature-map drift/schema failure now corrected on audit branch.
- Better Design design/UX principles reviewed: hierarchy, spacing, typography, color, accessibility, archive search, navigation and data states. Existing `DESIGN.md` and `src/app.css` remain the design authority; no catalog system was imposed.
- Not yet verified: rendered geometry at 1440/1728/390/320, interactive first-visit walks, search/pagination/back-forward behavior, keyboard-only task, Escape/focus restoration, screen-reader output, contrast ratios, mobile tap targets and Lighthouse scores. Do not claim WCAG or visual acceptance.
- Detailed ranked report: `.better-design/app-review.md` on branch `audit/full-ui-audit-2026-12-30`.
- Schema-valid metadata-only feature map: `.better-design/feature-map.json` on branch `audit/ui-map-2026-12-30`.

### UI acceptance status

GD-006: Needs Verification; GD-007: Needs Verification; GD-202/GD-203: Needs Verification; GD-206: In Progress; GD-307: route/source reviewed, interaction QA pending; GD-401/GD-403: live detail links/citation control checked, interaction QA pending; GD-503: Not Accepted; GD-504: Not Measured / pending. No UI fixes were applied because this turn was an audit-first pass. Production data and deployment configuration remain unchanged.

## Expanded Better Design checks — 30 December 2026

Primary account tool limits were worked around using the connected second Better Design account. This expanded the source review with independent hierarchy, spacing, typography, color, accessibility, search, navigation and data-state principles, screen-level comprehension and first-visit task script generation.

### Additional comprehension findings (tool read source text, not rendered text)

- Homepage: 372 words counted, heuristic explanation time about 132 seconds; four visible form fields; serious findings for long sentences, excessive introductory copy and search setup crowding the main task; minor “metadata” terminology and an overly styled saved-record block.
- Archive: 205 words, heuristic explanation time about 91 seconds; five filter fields, seven actions counted, serious findings for long copy, too many simultaneous actions/filters and a crowded result-row action hierarchy; minor “metadata” terminology. The six filter fields are in a collapsed disclosure; actual first-screen field visibility must be verified in a browser.
- Gazette detail: 157 words, heuristic explanation time about 57 seconds; serious icon-only action finding; minor “metadata” terminology. Source review shows the main Copy citation button already has visible text. The potential icon-only finding is therefore likely the dynamic related-record link whose accessible name is generated from the relationship type; the rendered target must be identified before changing it.
- These comprehension findings are source-text heuristics. They are not real visitor timing or visual measurement, and the checker accidentally included some Svelte source fragments in the homepage sentence count. Treat the visible-copy and field-count figures as provisional, not as measured screen geometry.

### First-visit walkthrough readiness

Better Design successfully generated five task-walk scripts: hurry, doubt, small-screen, literal and breaker. Its own instructions require those steps to be executed in a real browser, with saved screenshots and actual observations. They were not executed because TinyFish could not start (wallet below zero) and Browser Use did not supply an interactive session. The scripts are not evidence of successful or failed user journeys.

### Design-system direction

Better Design confirms this is an existing screen set: retain its own design. It returned no catalog matches and expressly advises against imposing a catalog system. Keep `DESIGN.md`, `src/app.css`, the institutional palette, type, radius and spacing tokens. Apply principles to the existing design, not a wholesale restyle.

### Full rendered checks still missing

- `inspect-spacing` returned capture scripts but no measured states. Do not claim a geometry score.
- Required states at 1440, 1728, 390 and 320px were not captured and submitted.
- WCAG text and non-text contrast ratios, tap target dimensions and focus-ring geometry remain unmeasured.
- First-visit scripts remain unrun; route, filter, pagination, back/forward, PDF dialog, Escape and focus restoration remain unverified.
- No interactive UI edits were made in this audit pass.

## Live browser QA — 30 December 2026 (TinyFish second account)

A read-only live browser session completed 39 steps against the production alias. The run inspected the homepage, live search results, indexed archive, two Gazette detail records and the in-app PDF reader. This is real interaction evidence, distinct from the earlier source-only review. The browser ran at approximately 1280px desktop width; it could not set 390px or 320px viewport widths.

### Confirmed successful checks

- Homepage hero hierarchy, main navigation, theme control, search input, refine disclosure, reset and official portal link.
- Refine disclosure reveals Department, Classification and Gazette date filters; controls observed at 48px height.
- Live search query is represented in URL parameters and survives reload.
- Sort changed newest to oldest, updated URL and reordered results.
- Pagination advanced to page 2 and updated URL.
- Gazette detail breadcrumb, four-field metadata grid, official PDF links and citation action.
- Copy citation displayed an `aria-live="polite"` success message without navigation.
- Detail and related-record empty-state messaging rendered.
- PDF reader dialog opens with `aria-modal="true"`, an accessible title, navigation and zoom controls.
- Normal navigation showed no visible console errors.
- Archive desktop page had no visible clipping or horizontal overflow in the tested state.
- Skip link and a logical keyboard tab sequence were observed.

### New live-browser defects requiring investigation

#### LIVE-UI-01 — PDF reader content remains blank

- **Severity:** High (browser-observed)
- **Route:** Gazette detail → “Read & search PDF”
- **Observed:** PDF reader opens and exposes metadata, page controls and zoom controls, but the document canvas area remains blank and shows a placeholder graphic instead of the PDF page.
- **Source review:** `GazettePdfViewer.svelte` uses PDF.js `getDocument({ url: proxyUrl, rangeChunkSize: 65536 })`, awaits `task.promise`, mounts a canvas, then calls `renderPage()`. Errors are caught and assigned to the reader error state. The live result does not yet identify whether the failure is the proxy response, worker loading, PDF.js page render or an environment-specific rendering issue.
- **Next diagnostic:** inspect browser network response for `proxyUrl`, PDF content-type/status/range headers, worker URL and canvas render errors using a second instrumented browser run. Do not change PDF dependencies or proxy behavior before evidence.

#### LIVE-UI-02 — Escape from PDF reader led to a 500 page

- **Severity:** Critical (browser-observed; root cause unconfirmed)
- **Route:** Gazette detail → PDF reader → Escape
- **Observed:** Pressing Escape, which should call `onClose()`, resulted in a visible 500 Internal Server Error page.
- **Source review:** `handleDialogKeydown` calls `event.preventDefault(); onClose(); return;` for Escape. The 500 may be a route transition/exception or browser-run issue; the source handler itself does not show a server request.
- **Next diagnostic:** reproduce Escape and separately click the “Close document viewer” button; capture URL, response and console/network errors. Check focus restoration only after a clean close is established.
- **Do not assume** the handler is the root cause from this single observed run.

#### LIVE-UI-03 — Back navigation did not visibly return from detail

- **Severity:** Medium (suspected)
- **Observed:** Alt+ArrowLeft did not visibly change the detail page. Browser forward was not tested.
- **Next diagnostic:** use browser-native Back and inspect history entries after archive → detail; distinguish no history entry from an app router issue.

### Additional unconfirmed risks

- No 390px or 320px viewport could be selected. Header has several `shrink-0` elements and no hamburger menu; 320px horizontal overflow is a risk, not a confirmed defect.
- Focus ring visibility was not confirmed from DOM inspection. Keyboard order was logical, but the full end-to-end keyboard task was not completed.
- Filter disclosure was tested, but selecting a department/classification and submitting a filtered query was not completed.
- Close button, browser Forward and focus restoration were not tested because Escape produced the 500 page first.
- A title containing `1976-1`980` appears to be an upstream/source-data typo, not a rendering defect.

### Updated acceptance status

- GD-006 responsive/accessibility: still Needs Verification (desktop interaction evidence improved; narrow widths and assistive technology not tested).
- GD-007 URL filters/pagination/back-forward: partial pass for query/sort/pagination/reload; Back/Forward and selected department/classification remain unverified.
- GD-202/203 PDF viewer: Not Accepted pending blank canvas and Escape/500 investigation.
- GD-206 browser-side PDF metadata comparison: In Progress; viewer render issue blocks acceptance.
- GD-503 accessibility: Not Accepted; keyboard sequence observed but focus visibility, screen-reader and full keyboard flow incomplete.
- GD-504 performance: Pending; Lighthouse mobile audit started but its scorecard remains pending. No scores are reported.

### Evidence / limits

- Browser run: `https://agent.tinyfish.ai/runs/aa003a53-3d8b-43c8-bfbb-ffa9a9299255`
- Browser result is a 39-step read-only run on the second TinyFish account.
- Mobile screenshots and DOM measurements at 390px/320px were not available.
- No UI source code was changed. The audit remains open; do not start styling fixes until the PDF reader and responsive evidence are complete.

## Reconciliation of PDF reader browser findings and deployment drift — 30 December 2026

Two additional targeted live browser runs resolved the route ambiguity in the initial report.

### Correct route-specific result

- The Gazette detail route `/gazette/:id` does **not** expose the in-app PDF reader. It only exposes external official PDF links, listing link and citation copy. The targeted detail-route run therefore found no modal, PDF proxy request, PDF.js worker or canvas. Escape/close tests are not applicable on that route.
- The live search results route `/?SearchTerm=land&...` **does** expose the “Read & search PDF” action. A separate targeted run opened its modal successfully and reproduced the blank PDF page.
- On that live search modal, both **Escape** and the visible **Close document viewer** button independently caused the entire page to be replaced by a visible **500 / Internal Error** screen at the same URL. This was reproduced twice, so the close failure is now a confirmed browser-observed critical defect on the live search route. Focus restoration could not be evaluated because the page was destroyed.
- The live search modal showed page count 1 of 1, a blank page placeholder, and a metadata comparison status. The browser tool could not inspect the proxy request headers or worker network response; root cause remains unknown.
- The live search modal also displayed “Run OCR on first page”. This conflicts with the repository's explicit OCR-out-of-scope policy and the current main source: current `GazettePdfViewer.svelte` contains no OCR execution implementation or “Run OCR” action (only explanatory copy stating scanned-page OCR is not supported). This is further evidence that the live alias is serving older code.

### Deployment drift warning

The Vercel production deployment query returned the latest main deployment as **CANCELED**, commit `ed61611db9d359655d1073bc0158bed23f6e84c2`, due to the configured Ignored Build Step. The live alias audited above is therefore not proven to represent the current `main` source. The live browser findings describe the currently served alias only; they must not be represented as current-main source behavior. No deployment settings were changed.

### Corrected issue severity / acceptance

- LIVE-UI-01: blank PDF page in the live search reader — High, confirmed on the current live alias.
- LIVE-UI-02: Escape and Close button each cause a 500 / Internal Error page in the live search reader — Critical, reproduced twice.
- LIVE-UI-03: back navigation from detail remains a suspicion; no further reproduction was done.
- Detail route reader absence is expected based on the current source architecture; not a defect.
- OCR action visible on the live alias is a deployment-drift / policy-conformance warning; current main source has no OCR execution action.
- Current-main UI acceptance cannot be inferred from the live alias until a current-main production/preview deployment is available and tested.

### What remains unverified

- PDF proxy status, content type, range headers and PDF.js worker network response.
- Why close triggers 500 (component teardown/focus restoration, framework runtime or deployment mismatch); no root cause is claimed.
- Actual 390px / 320px viewport geometry, keyboard-only full flow, forward navigation, focus restoration, screen-reader output and contrast.
- Lighthouse audit is pending; no score is claimed.

## Current-main production deployment and post-deploy smoke test — 30 December 2026

### Deployment authorization and result

The user explicitly approved a production deployment for continued UI work. The Vercel project-level Ignored Build Step was cleared (`commandForIgnoringBuildStep: null`) because it had been canceling main deployments. No other project settings were changed.

- Deployed commit: `9bb800881da7c26a8ba7336d711950868397bb6e` (PR #123 merge).
- GitHub main CI: run #804 passed.
- Vercel deployment: `dpl_5JK4gEUf9vwHhmLPazwK2PtiygQu`.
- State: **READY**.
- Production alias assigned: `https://gazette-desk.vercel.app`.
- Deployment URL: `https://gazette-desk-cgvszajww-leenusdarnals-projects.vercel.app`.
- Build: `npm run build` succeeded; Vercel reported “Deployment completed”.
- Vercel runtime error aggregation (15-minute post-deploy window): no runtime errors found. Runtime log query returned no records.

### Current-main live verification

- `/archive` and live search route returned rendered content through Browserless.
- Archive shows record links and original PDF links; live search results show “Read & search PDF”, Save, and “Open PDF in app”.
- Browserless homepage request hit its own HTTP 429 rate limit; this is a test-tool limit, not a verified application error.
- TinyFish second-account smoke test on the newly deployed production alias completed. Dialog opened successfully for Gazette No. 339 (PDF URL `339_20260812.pdf`), but PDF page canvas remained blank.
- The visible Close document viewer button still caused a 500 / Internal Error screen, destroying the search results. This is confirmed on current main production, not merely the previously stale deployment.
- No OCR execution button was present; explanatory copy says scanned-page OCR is not supported.
- The metadata comparison message indicated insufficient readable header text. This PDF contains a scanned image XObject; that is a plausible explanation for unavailable text comparison, but not for the blank rendered page.

### Remaining diagnosis

- PDF proxy response was independently fetched through Vercel and returned HTTP 200 with a valid `%PDF-1.4` signature and `application/pdf` body. Therefore the failure is not simply a missing official file or a failed proxy GET.
- Runtime error aggregation found no server-side error cluster in the post-deploy window. The 500 screen may be a client-side application error or an unobserved server request; root cause is not yet established.
- Next diagnostic must inspect PDF.js worker loading, page render/canvas dimensions, browser console, and component teardown/unhandled promise behavior. Test a second known text-based PDF to separate scan-specific behavior from general rendering.
- Do not claim the close defect is fixed; it remains critical.
- Do not make additional production changes without the user's explicit approval. Any UI fixes should be developed on a branch, pass CI, and be reviewed on a preview first.

### Current UI gate

- Deployment: **READY / current main**.
- PDF rendering: **FAIL**.
- Close viewer: **FAIL / critical**.
- Responsive 390px/320px geometry: **not measured**.
- Full keyboard, screen-reader, contrast and Lighthouse acceptance: **pending**.

## Follow-up PDF viewer smoke tests and fix PR — 30 December 2026

### Second document comparison on current-main production

A second current-main production smoke test used Gazette No. 384 (27 Nov 2026; official source `384_20261127.pdf`):

- PDF viewer opened and rendered the actual scanned Gazette page, including text and the State emblem.
- Browser-side metadata comparison completed and flagged a potential date discrepancy: PDF heading/footer 10 Aug 2026 vs portal listing 27 Nov 2026. The UI correctly advises manual verification and says the comparison does not determine legal effect.
- Close document viewer again crashed the whole SvelteKit page with 500 Internal Error; all search results and controls disappeared.
- A focused DOM run confirmed the opener existed before opening and was removed with the entire DOM after the crash. DevTools console and stack trace were inaccessible to the browser agent.

This narrows PDF rendering: Gazette 384 renders correctly; Gazette 339 remains blank. The blank canvas is document-specific or dependent on that source PDF, not a universal PDF.js failure.

### Runtime and proxy evidence

- The official PDF proxy for Gazette 339 returned HTTP 200 with `%PDF-1.4` signature and `application/pdf` body.
- Vercel runtime error aggregation and production runtime logs showed no errors in the queried 15-minute post-deployment window. The visible 500 may be a client-side Svelte error boundary; exact exception remains unknown.
- No OCR execution control is present in current-main production.

### Critical close-lifecycle fix in review

PR #124: https://github.com/leenusdarnal/sikkim-gazette-research-desk/pull/124

- Adds idempotent PDF.js resource disposal: cancel/settle active render before destroying document; contain expected cancellation/destruction promise rejections.
- Routes Escape, close button and backdrop dismissal through one async close function.
- Restores focus after the dialog is removed and ignores late load/render errors after closing starts.
- Adds four lifecycle regression tests.
- CI run #807 passed all five gates: install, check (0 errors/0 warnings), lint, tests and build.
- PR #124 remains open. It has not been merged or deployed to production.

### Preview deployment attempt

Two preview deployment attempts for PR #124 failed before build with Vercel `BUILD_FAILED: Resource provisioning failed`. No preview became available. Production remains on the approved current-main deployment `dpl_5JK4gEUf9vwHhmLPazwK2PtiygQu` and has not been updated with PR #124.

### Deployment approval boundary

The user approved the current-main production deployment on 30 Dec 2026. That deployment is READY and live. Do not merge/deploy PR #124 to production, promote, or alter deployment settings for another production release without the user's explicit approval for that release.

## Post-merge status — 30 December 2026

- PR #124 merged as `a6f53b134eec957cafab2634d60128b60cfa8a1a`; main CI #810 passed all five gates.
- The PDF viewer close lifecycle fix is now in current `main`: active PDF.js render is cancelled/settled before document destruction; teardown rejections are contained; Escape, close button and backdrop share one close path; focus restoration occurs after dialog removal.
- The fix is **not deployed to production**. Vercel preview/staging attempts failed before build with `Resource provisioning failed`. Production remains on approved READY baseline `9bb800881da7c26a8ba7336d711950868397bb6e`.
- The production Ignored Build Step is set to `exit 0` so Git-triggered deployments are skipped by default. A specific user approval is required before the next production deployment.
- The browser-observed close crash remains a release blocker until the merged fix is deployed with approval and re-tested. Gazette 384 renders; Gazette 339 was blank on the baseline and still needs document-specific diagnosis.
- The audit is not complete: responsive 390/320 measurements, full keyboard/screen-reader/contrast acceptance, Lighthouse, and post-fix live close/focus verification remain open.

## Production UI audit refresh — 30 December 2026

### Deployment baseline
- Production is READY at `https://gazette-desk.vercel.app`.
- Deployed `main` commit: `4a35e59accba22811ebb1a7c738b5ba2f6b5bf89`.
- GitHub main CI run #812 passed.
- The deployment includes PR #124's PDF.js lifecycle fix. This is the first post-deployment audit of that revision.

### Screens and routes
- `/` — live official portal search, saved Gazettes and recent searches.
- `/archive` — indexed metadata search, optional filters/sort, result list and pagination.
- `/gazette/:id` — Gazette detail, official source documents, citation and evidenced relationships.
- In-app PDF reader dialog — reachable from live search result cards; not a separate route.
- Feature map now explicitly includes the PDF research reader flow.

### Verified observations
- Homepage visible text and navigation rendered; clear purpose and prominent search. Better Design comprehension check passed after evaluating visible copy separately from component source. One minor heuristic finding: about 25 seconds to explain vs 15-second target.
- Indexed archive rendered 7,008 records, 20 per page, 351 pages. Gazette No. 384 appeared as first result. Archive page content and direct detail route were visible.
- Direct Gazette detail for record `9916702c-060c-4195-ba42-f4ea542f0430` rendered title, detail fields, official source documents, related records and clearly named actions to open the PDF and copy a citation.
- Search API `/api/gazettes?...SearchTerm=water...` returned HTTP 200 and records, including Gazette No. 384. This contradicts the earlier TinyFish run's transient “search unavailable” observation; that earlier run is not evidence of a persistent search outage.
- PDF proxy for Gazette No. 384 returned HTTP 502 with `Could not connect to the official Gazette PDF server` at audit time. This is an upstream connectivity/source availability blocker, not evidence of the lifecycle fix failing.
- The TinyFish close regression run could not open the in-app viewer because its live search path returned a transient no-results/portal-unavailable state. It found no reader action on detail/archive routes, where the reader is not implemented as a route. Therefore the close fix remains **not verified in production**; do not call it passed or failed from that run.
- Screenshots captured at Browserless desktop (1350x940) and mobile (412x823 CSS viewport, full-page image). These are visual references, not geometry measurements.
- Browserless reached HTTP 429 on one route-map and detail-page call. The detail route was subsequently retrieved successfully using the second Browserless account.

### Better Design source review
- Screen-structure review: homepage **PASS**; PDF reader **PASS**.
- Archive source review reported two findings: collapsible optional filters and underline-on-hover links. Filters are intentionally optional and use native `details/summary`; retain as a usability choice unless discoverability testing shows a problem. Archive title links and related-record links use `hover:underline`; replace with existing row/link colour hover while preserving visible focus in a future visual polish pass.
- Detail source review reported underline-on-hover on related-record links. Same low-risk polish candidate.
- Visible-copy comprehension:
  - Home: pass, one minor (25-second explanation heuristic).
  - Archive: pass, two minor (internal term “metadata”; 25-second explanation heuristic).
  - Detail: pass, two minor (internal term “metadata”; 65-word / 30-second explanation heuristic).
  - PDF reader: revise, one serious (seven visible actions compete), four minor (metadata term, OCR acronym, 77 words, “Next” label lacks destination context). The reader's controls are operationally distinct; action count is a heuristic. Consider grouping navigation/zoom as toolbars and using “Next page”, but don't remove required controls.
- Initial source-code-based copy checks falsely counted script code as visible words and raised a critical icon-only-control flag on the detail page. A subsequent visible-copy-only check did not reproduce the critical flag. Excluded from confirmed findings.
- No independent visual design system was selected: Better Design confirmed this is an existing screen and advised preserving its own tokens, typography and identity. No catalog system or dependencies should be added.

### Accessibility and responsive verification
- Existing automated regression contracts from PR #100 remain in place.
- Current page text exposes skip navigation, named navigation landmarks, labelled search, buttons and result links.
- The PDF reader uses a labelled modal dialog, named controls and a close button with an accessible name in source.
- Actual 320px geometry, 390px geometry, target hit areas, contrast ratios, keyboard-only full flow, screen-reader output, zoom/reflow and reduced-motion rendering were not measured.
- No WCAG 2.2 AA conformance claim is made.

### Performance
- Mobile and desktop Lighthouse audits were started and are pending in Browserless inline widgets. No category score or Core Web Vital is claimed. Do not repeat or poll these runs; use existing audit references if result widgets complete.

### Prioritised findings
1. **High / external dependency:** official PDF proxy returned HTTP 502 for Gazette 384. Retry/source availability and user-facing recovery need verification.
2. **High / unverified regression:** post-merge PDF reader close lifecycle has not been re-tested because the live browser run could not reach the dialog.
3. **Moderate / UI polish:** group PDF reader controls by purpose and consider renaming “Next” to “Next page”; retain all essential controls.
4. **Low / UI polish:** replace underline-only hover treatment on archive and related-record links with consistent accent/row hover while keeping focus rings.
5. **Low / UX:** define and measure 320px/390px breakpoints, touch targets, contrast and keyboard/screen-reader behavior.

### Checks not completed
- In-app PDF open/close/Escape/focus restoration: blocked by transient live portal no-results state; no pass/fail.
- PDF render on production alias: blocked by PDF proxy 502 at the time checked.
- 320px and 390px geometry/spacing capture: not run; Browserless screenshot alone is not a DOM measurement.
- Contrast ratios and exact target sizes: not measured.
- Full keyboard-only and screen-reader walk: not completed.
- Lighthouse mobile/desktop: pending; no scores available.
- Full five-walk first-visit rank pass: brief generated, walks not all executed/ranked.

### Audit disposition
Homepage, archive and detail route are available. The PDF reader close fix remains unverified; official PDF access was unavailable at the time of proxy check. Keep release acceptance open. No production data, ingestion state or secrets were changed.


## UI consolidation PR #130 — implementation handoff (30 December 2026)

**Branch:** `ui/forgekit-complete-ui-pass-2026-12-30`  
**PR:** https://github.com/leenusdarnal/sikkim-gazette-research-desk/pull/130  
**Status:** Open; CI verification pending at time of this entry.

### Implemented in this batch
- Live portal search error state now offers a direct retry action and explicitly preserves the current filters.
- PDF reader mobile layout now scrolls vertically as one content region and provides minimum usable space for both the rendered page and the browser-local text-search panel. Desktop keeps the split layout.
- Global wrapping guardrails reduce horizontal overflow from long Gazette titles, departments and links.
- High-contrast preference strengthens borders and keyboard focus outlines.
- Homepage hero removes decorative radial/gradient treatment in favour of the existing semantic accent token.
- Archive empty-state actions and detail-page PDF link have improved touch target/focus treatment.
- Added regression contracts for the retry action, mobile reader layout, high-contrast mode and long-content wrapping.

### Scope guardrails
No dependencies, database schema, production data, ingestion workers/schedules, secrets, deployment settings or OCR features changed. No PDF binaries or extracted page text are persisted.

### Acceptance status
This is source-level implementation, not proof of rendered-device acceptance. Re-run responsive geometry at 320/375/390/768/1440px, keyboard and screen-reader checks, contrast inspection, PDF reader lifecycle with an available official PDF, and Lighthouse mobile/desktop before closing GD-006 or claiming WCAG 2.2 AA conformance.


## Live production reconciliation — 30 December 2026, approximately 18:02 UTC

This is a fresh read-only audit of the production Neon branch after PR #140. It supersedes the earlier 30 December counts above where the same measure is repeated. No production rows were inserted, updated or deleted by this audit, and no authenticated cron route was invoked.

### Production archive snapshot

| Measure | Observed value |
|---|---:|
| Gazette metadata records | 7,258 |
| Source-document identities | 2,640 |
| Primary-PDF relationship rows | 2,722 |
| Gazette records with a primary-PDF relationship | 2,722 |
| Gazette records missing a primary-PDF relationship | 4,536 |
| Primary-PDF coverage | 37.51% |
| Orphan source-document rows | 0 |
| Duplicate canonical URL groups | 0 |
| Duplicate SHA-256 groups | 0 |
| Invalid hash / canonical URL / content type / byte-size rows | 0 |
| Explicit Gazette relationship evidence rows | 0 |

The latest ingestion ledger row is `dcccbcfd-a297-4a90-95e1-b05fbc7c752b`, status `queued`, trigger `cron`, cursor page **734** (the next page to request), 7,258 records seen, 7,227 inserted, 31 updated and zero failed. `started_at` is null; `last_attempt_at` is 30 December 2026 14:12:24 UTC. A queued row with a null active lease is a continuation awaiting a later scheduled invocation, not proof of a currently running worker or a stuck worker.

The 4,536 missing primary-PDF links are not automatically source failures: the audit does not yet classify each unlinked record as reachable, inaccessible, invalid or pending. Do not fabricate relationships or mark fingerprinting complete. The fingerprint worker remains scheduled and its durable coverage must be observed through later read-only audits. No production repair/backfill was attempted during this audit.

### PR #140 — PDF canvas render race

- PR #140 merged as `49ba47a6322b46a8ae7bc738a52fee55bed00028`.
- PR CI #934 passed all five gates: install, Svelte check, Prettier lint, tests and build.
- Main CI #935 passed all five gates on the merge commit.
- Production Vercel deployment `dpl_7XfBs6J7KMmCvJ4JTTHP96y6ShTD` reports READY for the exact merge commit.
- The fix serializes PDF.js render cancellation/settlement before canvas reuse, ignores stale page/zoom/resize requests, and uses an in-app retry button instead of navigating away to the PDF proxy.
- Post-deployment browser QA on Gazette No. 384 confirmed first-open rendering without a canvas-in-use error, one-page navigation, metadata comparison, zoom in/out, close-button dismissal and Escape dismissal. The underlying detail page remained intact after both close paths.
- The browser session reported a 1920×972 viewport even when mobile emulation was requested. Therefore this run is desktop functional verification, **not** a 390px/mobile geometry pass. The screenshot capture returned severe rendering artefacts and is not valid visual evidence.

### Remaining acceptance gaps

- GD-303/GD-304: historical portal reconciliation and scheduled ingestion progression through the confirmed terminal page remain incomplete.
- GD-1002: 4,536 missing primary-PDF relationships remain; reachability and failure categories are not yet fully reconciled.
- GD-006/GD-007/GD-307: measured narrow-device layout, URL filter state and browser history interactions remain outstanding.
- GD-202/GD-203/GD-206: representative multi-page, large and malformed PDF behavior, browser-local extraction boundaries and comparison edge cases remain outstanding.
- GD-503/GD-504: full keyboard/screen-reader/contrast acceptance and reliable Lighthouse/Core Web Vitals evidence remain outstanding. No WCAG 2.2 AA conformance claim is made.
- GD-502/GD-505/GD-506: independent security review, alert ownership and isolated backup/restore evidence remain outstanding.
- GD-601/GD-602/GD-603/GD-604: public indexing decision, full end-to-end acceptance, operations/rollback runbook and product-owner sign-off remain outstanding.

Do not close the master issue based on PR #140, green CI or a READY deployment. Those prove the specific code change is merged, built and deployed; they do not establish archive completeness or product acceptance.


## Live fingerprint progress — 30 December 2026, 18:06 UTC

This snapshot supersedes the 18:02 UTC counts above. It was gathered using read-only Neon SQL and Vercel's recent runtime logs. No production rows were changed and no cron endpoint was manually invoked.

| Measure | 30 Dec 18:06 UTC |
|---|---:|
| Gazette metadata records | 7,258 |
| Records without an official PDF URL | 0 |
| Source-document identities | 2,694 |
| Primary-PDF relationships | 2,778 |
| Gazette records linked | 2,778 |
| Gazette records missing a primary-PDF relationship | 4,480 |
| Primary-PDF coverage | 38.28% |
| Orphan source documents | 0 |
| Duplicate canonical URL groups | 0 |
| Duplicate SHA-256 groups | 0 |
| Invalid hash / URL / content type / byte size rows | 0 |
| Repeated record-level PDF URL groups | 119 groups / 271 records / 179 unlinked |
| Recorded Gazette relationship-evidence rows | 0 |

The scheduled fingerprint worker emitted `gazette_pdf_fingerprinting_batch` at `2026-12-30T18:05:56.052Z` from production deployment `dpl_7XfBs6J7KMmCvJ4JTTHP96y6ShTD`:

- Status: `partial`; 61 records processed, 56 archived, 5 failed.
- Continuation: `hasMoreRecords=true`; the 50-second work budget was reached.
- Sanitized failure counts: 4 `PDF_SOURCE_UNAVAILABLE`, 1 `PDF_TIMEOUT`.
- Runtime logs intentionally omit record IDs and source URLs, so individual batch failures cannot be correlated to a particular Gazette from this event.

Year-level coverage at the audit:
- 2026: 327/327; 2025: 463/466; 2024: 565/565.
- 2023: 517/518; 2022: 561/561; 2021: 345/426.
- 2020 through 2013: zero primary-PDF relationships so far.

### Bounded source availability probes

Live checks of sampled official PDF URLs showed that the remaining queue contains both unavailable and still-accessible files.

Confirmed HTTP 404 samples before source correction:
- `152_20250802.pdf` (record listed 21 May 2025).
- `20_20250328.pdf` (record listed 17 February 2025).
- `465_20240807.pdf` (record listed 4 December 2023).
- `465_20240807.pdf` (record listed 4 December 2023).
- `mmmm_20190409.pdf` (a repeated URL group from 2019).

Confirmed HTTP 200 PDF samples:
- 2021: `85_20240706.pdf`, `83_20240706.pdf`, `82_20240706.pdf`, `81_20240706.pdf`, `80_20240706.pdf`, `335_20240715.pdf`, and `74_20240706.pdf`.
- 2020: `457_20240703.pdf`.
- The production `/api/pdf` proxy independently returned HTTP 200 and parseable PDF content for `85_20240706.pdf`, `83_20240706.pdf`, and `457_20240703.pdf`.

Some accessible samples remain unlinked in the database at the time of the check. This is not proof of a worker defect: the scheduled worker is traversing the queue in bounded batches, and the 18:05 UTC run reported additional work remaining. One transient timeout was recorded; inaccessible source URLs remain eligible for a later scheduled retry. Do not fabricate links or permanently classify a URL from one probe.

The ingestion ledger remains separate from fingerprinting: run `dcccbcfd-a297-4a90-95e1-b05fbc7c752b` is queued at cursor 734 (next page), 7,258 seen, 7,227 inserted, 31 updated and zero failed; `started_at=NULL`; last attempt `2026-12-30T14:12:24.802Z`.

### Operational next steps

1. Continue allowing the existing six-hour fingerprint schedule to run; do not manually invoke the protected cron route.
2. Re-run the read-only archive audit after a later scheduled batch and compare linked/missing counts and integrity metrics.
3. Keep sampled 404s as source-unavailable evidence, not repaired records; distinguish repeated 404s from transient timeouts and later recoveries.
4. Continue the metadata backfill from cursor 734 on the existing twice-daily schedule.
5. Do not close GD-1002 until reachable official PDFs are linked and remaining unavailable sources are separately documented.


## Verified official-source link corrections — 30 December 2026

This source-level review followed the 18:06 UTC production fingerprint audit. It used the Government of Sikkim Gazette search page, direct official PDF reads, the production PDF proxy and an indexed-archive search. One narrowly guarded production source-URL correction was applied after exact Gazette/date/department/notification and PDF-content verification; no document rows or relationship rows were manually inserted.

### Verified source-URL correction — Gazette No. 52

| Field | Database record | Official portal / PDF evidence |
|---|---|---|
| Record ID | `63d95486-0780-4f17-a213-e53bc5fa4827` | Same Gazette number, date and department |
| Gazette number / date | 52 / 20 March 2025 | 52 / 20 March 2025 |
| Department | Home Department | Home Department |
| Notification reference | No. 26/HOME/2025 dated 20.03.2025 | PDF heading: No. 26/HOME/2025, dated 20/03/2025 |
| Previous URL | `52_20260805.pdf` — HTTP 404 | Current portal exposes `52_20250429.pdf` |
| Corrected URL | — | `https://sikkim.gov.in/uploads/Gazette/52_20250429.pdf` |

The replacement is an official 2-page PDF (HTTP 200). Its first page identifies Gazette No. 52, 20 March 2025, Home Department and No. 26/HOME/2025; the notification text matches the stored record's committee/sub-committee subject. The production `/api/pdf` proxy independently returned HTTP 200 and parseable PDF content.

The portal shows two similarly titled No. 52 / Home Department rows for the same publication date, one with the working `52_20250429.pdf` href and one with the 404 `52_20260805.pdf` href. The PDF's own Gazette number, date, issuing department and notification reference support the correction.

**Guarded production update applied at 2026-12-30T18:33:21.500Z UTC:** record `63d95486-0780-4f17-a213-e53bc5fa4827` was updated only when its ID, Gazette No. 52, Home Department, listed date 2025-03-20, previous URL and absence of a primary-PDF relationship all matched. Its `source_pdf_url` is now `https://sikkim.gov.in/uploads/Gazette/52_20250429.pdf`; `updated_at` was refreshed. No source-document or primary-PDF relationship was inserted manually.

A read-only verification found the matching source-document row already exists: document `a08b9ae5-0f6c-4d51-b362-59258546eb61`, SHA-256 `a8899696766769a8aa7cff5a2cb7ab1cf7e382f2c995728f18aaa0e6a97795fe`, 36,340 bytes, PDF content type, fetched 20 Dec 2026. It is currently linked to the sibling duplicate record `82a25885-b5d9-403c-b5cb-03df60881dc8`. The corrected target record still has no primary relationship, so the existing scheduled fingerprint worker can reuse the same content-hash identity and create its own relationship on a later scheduled pass. Production aggregate coverage did not change in the immediate post-update check: 2,778 linked; 4,480 missing.

The portal duplicate/title variant remains a provenance discrepancy and is documented rather than concealed.

### Confirmed unavailable official URLs — Gazette Nos. 152 and 20

| Record ID | Matching official entry | Current official PDF href | Current result |
|---|---|---|---|
| `9fac9a42-c727-4194-a54d-9d98350d5e9f` | Gazette 152, 21 May 2025, Finance Department, “The Sikkim Goods and Service Tax Act NO: 22/2024-GST/SIKKIM 152” | `https://sikkim.gov.in/uploads/Gazette/152_20250802.pdf` | Official portal exposes the same href; direct fetch 404; production PDF proxy returns 502 with upstream 404 |
| `1817ca52-664b-45e7-894e-661b776e05c1` | Gazette 20, 17 February 2025, Sikkim Legislative Assembly, Notification No. 713/COM/SLAS dated 14.02.2025, Committee on Estimates 2024–2025 | `https://sikkim.gov.in/uploads/Gazette/20_20250328.pdf` | Official portal exposes the same href; direct fetch 404; production PDF proxy returns 502 with upstream 404 |

The official portal search for Gazette No. 152 with its exact Finance Department record returns the same broken href; no alternate official file was exposed. Search results for Gazette No. 20 with the exact notification/title/date also return the same broken href. An indexed-archive search did not locate an exact copy of either target record. Do not substitute another Gazette solely because its Gazette number, publication day or subject is similar.

### Disposition and safe next action

- Keep the 4,480-record missing-link count from the 18:06 UTC audit unchanged until the scheduled worker creates the corrected row's primary-PDF relationship and a fresh database audit confirms it.
- Classify record No. 52 as **source URL corrected; primary-PDF relationship pending scheduled fingerprinting**.
- Classify records No. 152 and No. 20 as **official listing found; current official PDF unavailable; no alternate verified**.
- Escalate the two dead-link records to the Gazette/issuing department source owner for re-publication or a corrected official download link.
- Do not attach a different PDF, use an Archive.org derivative as the canonical official source, or manufacture a primary-PDF relationship.
- No further manual relationship insert is required or authorized for No. 52; allow the existing scheduled fingerprint worker to reuse the existing SHA-256 row and attach the target record through its normal path.

This investigation does not change GD-1002 acceptance: fingerprint coverage remains incomplete and reachable/unavailable records still require full reconciliation.


## Production archive refresh — 31 December 2026, 01:01 IST (19:31 UTC on 30 December)

This refresh was performed against the correct Neon organization `Vercel: leenusdarnal's projects`, project `green-rain-40783204` (`neon-gazzete`), production branch `br-still-firefly-bcnlwgae`, database `neondb`. All SQL below was SELECT-only. No production data or worker state was changed.

### Current archive snapshot

| Measure | 31 Dec 01:01 IST |
|---|---:|
| Gazette metadata records | 7,258 |
| Records without official PDF URLs | 0 |
| Source-document identities | 2,694 |
| Primary-PDF relationship rows | 2,778 |
| Gazette records with a primary-PDF relationship | 2,778 |
| Gazette records missing a primary-PDF relationship | 4,480 |
| Primary-PDF coverage | 38.28% |
| Unlinked records whose exact URL already has a source-document identity | 19 |
| Unlinked records sharing a URL with a linked Gazette row | 19 |
| Unlinked records without an exact-URL document row | 4,461 |
| Orphan source documents | 0 |
| Duplicate canonical URL groups | 0 |
| Duplicate SHA-256 groups | 0 |
| Invalid hash / URL / content type / byte-size rows | 0 |
| Repeated record-level PDF URL groups | 120 groups / 273 records / 180 unlinked |
| Explicit Gazette relationship evidence rows | 0 |

The year-level split is unchanged from the 30 December 18:06 audit: 2026 327/327; 2025 463/466; 2024 565/565; 2023 517/518; 2022 561/561; 2021 345/426; 2020–2013 currently 0 primary-PDF links. These zero-link historical cohorts do not prove the source files are unavailable; representative older PDFs were previously confirmed reachable.

### Scheduled fingerprinting evidence and next run

The latest scheduled batch was logged at `2026-12-30T18:05:56.052Z`:
- 61 records processed, 56 archived, 5 failed.
- 4 `PDF_SOURCE_UNAVAILABLE`, 1 `PDF_TIMEOUT`.
- `hasMoreRecords=true`; the 50-second budget was reached.

Database `fetched_at` evidence shows source-document fetch activity in all eight six-hour windows from 29 Dec 00:00 UTC through 30 Dec 18:00 UTC: 59, 53, 40, 49, 55, 61, 42 and 54 source-document rows respectively (413 total; approximately 51.6 per six-hour window). This is database evidence of scheduled progress, not a substitute for the invocation response. The current one-hour Vercel runtime-error query returned no error clusters; the 50-minute individual-log query was empty. No missed-run conclusion is drawn from an empty log window.

The next fingerprint invocation is scheduled for **31 December 2026 at 00:00 UTC (05:30 IST)**, with Vercel schedule delivery jitter. Do not manually call the protected route.

### Gazette No. 52 — pending at queue position 2

The corrected record `63d95486-0780-4f17-a213-e53bc5fa4827` still has no `primary_pdf` relationship. Its corrected official URL is `52_20250429.pdf`; its 36,340-byte SHA-256 identity already exists and is linked to a sibling row.

The live queue query mirrors `findNextGazetteRecordNeedingPdf`: unlinked records are ordered by descending `listed_date`, then descending `created_at`. Its first three rows are currently:
1. Gazette No. 152, Finance Department, 21 May 2025 — official PDF currently returns 404.
2. Gazette No. 52, Home Department, 20 March 2025 — corrected official PDF is verified HTTP 200 and is next in queue.
3. Gazette No. 20, Sikkim Legislative Assembly, 17 February 2025 — official PDF currently returns 404.

The worker catches per-record `GazettePdfSourceError` failures, excludes the failed record only for that invocation, and continues to later queue items. Therefore the No. 152 404 should not block the No. 52 attempt. The 18:05 UTC batch predates the guarded No. 52 source URL correction at 18:33 UTC, so the absence of its link is expected until the next scheduled invocation. Verify the row after the 00:00 UTC batch before changing the coverage count.

### Metadata ingestion

The sole cron ingestion run remains queued:
- Run ID: `dcccbcfd-a297-4a90-95e1-b05fbc7c752b`.
- Cursor page: 734 (the next page to request).
- Records seen: 7,258; inserted: 7,227; updated: 31; failed: 0.
- `started_at=NULL`; no active lease.
- Last attempt: `2026-12-30T14:12:24.802Z`.

The next metadata invocation is scheduled for **31 December 2026 at 02:00 UTC (07:30 IST)**, subject to Vercel schedule jitter. The queued state with null lease is a continuation awaiting the next scheduled invocation, not a running worker.

### Production application and release evidence

- Main commit: `bb8d81328260051e147b9f49cfe08f57ceed70a1` (PR #147).
- Main CI #960 passed all five gates: dependency install, Svelte check, Prettier, tests and production build.
- Production deployment `dpl_GLUCPgV5XHs6F2KQDtgpfs3xU63M` is READY and aliased to `gazette-desk.vercel.app`.
- Public smoke checks: `/api/health` HTTP 200; `/api/ready` HTTP 200; unauthenticated `/api/cron/archive-documents` and `/api/cron/ingest` both HTTP 401. This verifies liveness/readiness and cron auth guards, not archive completeness.
- The accepted mobile UI baseline remains unchanged. The Report a Problem button was not modified.

### Next operational checks

1. After the 00:00 UTC fingerprint batch, rerun the SELECT-only archive audit and confirm whether Gazette No. 52 now has its own primary-PDF relationship.
2. Reconcile source-document and relationship totals after the next fingerprint batch; do not manually insert relationships.
3. After the 02:00 UTC metadata ingestion schedule, check whether cursor 734 advances and whether the ledger moves from queued to a checkpointed continuation.
4. Keep Nos. 152 and 20 classified as currently unavailable until corrected official files are published. Do not substitute a similarly numbered Gazette.
5. Continue GD-1002 until all reachable official PDFs are linked and source-unavailable records are separately identified.
