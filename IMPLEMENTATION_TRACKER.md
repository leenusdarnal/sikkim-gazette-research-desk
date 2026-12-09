# Gazette Desk — Implementation Tracker

**Reconciled:** 9 December 2026  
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
| GD-303 | Idempotent metadata backfill and incremental ingestion | In Progress |
| GD-304 | Scheduled metadata ingestion | In Progress |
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
| GD-1001 | Read-only archive audit CLI | Implemented; local tests pass; GitHub CI pending |
| GD-1002 | Fingerprinting worker backfills missing primary-PDF relationships, continues after per-record failures and retries failures on a later schedule | In Progress — worker and regression tests implemented; production backfill remains 79 records pending deployment and scheduled execution |
| GD-1003 | SHA-256, official URL and file-size integrity checks | Implemented; production snapshot found no invalid document metadata; GitHub CI pending |
| GD-1004 | Duplicate URL/hash and orphan-document diagnostics | Implemented; production snapshot found zero duplicate URL/hash groups and zero orphan documents; GitHub CI pending |
| GD-1005 | Separate active lease from last-attempt time; compare-and-set run transitions and queued/stale diagnostics | In Progress — code and migration implemented; production additive migration applied; deployed verification pending |
| GD-1006 | Regression tests for missing links, duplicate documents and incomplete ingestion | In Progress — local suite passes (239 discovered, 234 passed, 5 skipped); GitHub CI pending |
| GD-1007 | Audit output, tracker and runbook reconciled to measured production state | Done for the 9 December 2026 read-only snapshot; refresh after deployment and fingerprinting run |

## Operational evidence and caveats

The latest known read-only production snapshot recorded 80 Gazette records, one fingerprinted document, one primary-PDF relationship and 79 records without primary-PDF links. The latest ledger row showed cursor page 9, 80 seen/inserted, zero failures and no finish timestamp. This snapshot is historical and must be refreshed before operational decisions. It does not prove a stalled worker or complete source coverage.

The worker code is bounded to up to 25 metadata pages and 100 PDF fingerprints per invocation within a shared 50-second budget. Actual throughput depends on upstream latency and document size. Cron schedule: 02:00 UTC ingestion and 03:00 UTC fingerprinting. Do not expose or manually handle `CRON_SECRET`.

The audit tool is read-only and does not invoke cron, write to Neon, alter a cursor, repair relationships or declare data complete. Warnings require operator interpretation. Backup/restore rehearsal, alert ownership, independent browser/device/accessibility/security review and the archive access decision remain release gates.

## Status definitions

- **Done:** implementation and acceptance evidence are recorded.
- **In Progress:** implementation or operational work remains.
- **Needs Verification:** code may exist, but the specified real-world or automated evidence is incomplete.
- **Decision Needed:** requires an explicit product/owner decision.
- **Not Started:** no accepted implementation/evidence recorded.


## GD-1002 / GD-1005 / GD-1006 / GD-1007 — verified production baseline (9 December 2026)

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
