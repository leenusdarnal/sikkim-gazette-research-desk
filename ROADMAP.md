# Gazette Desk — Implementation Roadmap

**Baseline:** 9 December 2026  
**Repository:** https://github.com/leenusdarnal/sikkim-gazette-research-desk  
**Production:** https://gazette-desk.vercel.app  
**Platform:** SvelteKit 3, Svelte 5, TypeScript, Tailwind CSS v4, Vercel and Neon PostgreSQL.

This roadmap is sequence-driven. Status is evidence-based; a merged change, a green CI run, a READY deployment, a production data backfill and user acceptance are distinct milestones.

## Product objective

Provide a dependable research interface for discovering Sikkim Government Gazette records, opening the original official PDF, comparing source evidence and creating accurate citations.

**Source-of-truth rule:** the official Gazette PDF is the source document. Portal listing metadata is discovery metadata. If listing data and PDF evidence disagree, preserve both values and flag a potential discrepancy; do not silently rewrite records or infer legal effect.

## Approved archive architecture

The persistent index is **Gazette metadata only**. Store listing metadata, official PDF URL, SHA-256, file size and provenance relationships. Link directly to the official Government PDF.

Do not store PDF binaries, extracted page text, OCR output or a server-side full-text/page-snippet index. The in-browser reader can extract selectable text and perform bounded, user-initiated OCR locally after a PDF is opened. This browser-local feature is separate from persistent archive indexing.

Consequences for scope:
- Archive search covers Gazette number, title, department, classification and listed date.
- Archive search does not provide extracted-PDF-text search, server-generated page snippets or page-level search results.
- Page-level text search, OCR and metadata comparison belong to the open-document browser workflow only.
- Any prior roadmap/tracker wording that implies persistent PDF text indexing is superseded.

## Current implementation and evidence snapshot

The indexed archive is deployed and connected to Neon. Earlier production smoke evidence recorded HTTP 200 for the homepage, `/archive`, `/api/health` and `/api/ready`, and HTTP 401 for unauthenticated cron access. These checks establish route availability, readiness and auth gating—not corpus completeness.

The latest read-only Neon snapshot recorded:
- 80 Gazette metadata records.
- 1 source-document fingerprint and 1 primary-PDF relationship.
- 79 records without a primary-PDF relationship.
- Latest ingestion ledger cursor page 9, 80 records seen/inserted, zero failures, and no finish timestamp.

Treat these as a dated snapshot, not a current live guarantee. Historical ingestion and PDF fingerprint coverage remain incomplete until independently reconciled. No authenticated cron should be manually invoked as part of a read-only audit.

The current worker implementation is bounded to up to 25 metadata pages and up to 100 PDF fingerprints per invocation, each with a shared 50-second work budget under a 60-second function limit. Actual throughput varies. The configured cron times are 02:00 UTC (07:30 IST) for ingestion and 03:00 UTC (08:30 IST) for fingerprinting.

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

1. Reconcile the historical metadata corpus against the official portal's current total and final-page behavior.
2. Observe scheduled ingestion runs and verify cursor progression, retry behavior, idempotency and terminal status.
3. Measure fingerprint coverage and investigate missing/invalid source relationships.
4. Complete real-browser, physical Android/iOS, keyboard, screen-reader and WCAG 2.2 AA verification.
5. Verify CSP, PDF.js and OCR worker behavior, CDN failure handling, OCR accuracy and memory/performance on representative devices.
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
