# Gazette Desk

A SvelteKit 3 research interface for discovering Sikkim Government Gazette records from the official portal.

## Platform

- SvelteKit 3, Svelte 5, TypeScript and Tailwind CSS v4
- Vercel application hosting and scheduled functions
- Neon PostgreSQL with Drizzle for the indexed archive

## Archive architecture (approved)

The persistent archive is **metadata-only**. It stores Gazette listing metadata, the official PDF URL, SHA-256 fingerprint, file size and provenance relationships. The official Sikkim Government PDF remains the source document.

The database does **not** store PDF binaries, extracted page text, server-generated OCR output or page-text search indexes. Do not add server-side PDF text extraction or persistent OCR tables without a new explicit product decision. The in-browser PDF reader extracts selectable text locally. Scanned-PDF OCR is out of scope and must not be implemented or reintroduced.

The archive search at `/archive` searches Gazette metadata (Gazette number, title, department, classification and listed date) and opens official PDFs through the same-origin reader/proxy. It does not promise extracted-text search, page snippets or archive-wide full-text search. PDF inspection and page-level reading happen after the user opens the source document.

## Development and verification

Requirements: Node.js 22.17.x and npm.

```sh
npm ci
npm run dev
```

```sh
npm run check
npm run lint
npm test
npm run build
npm run audit:archive
npm run smoke:live
```

The archive audit requires `DATABASE_URL`. It performs SELECT-only queries and does not mutate production data. Use `npm run audit:archive -- --json` for machine-readable output. The optional `--expected-record-count` argument compares the live `gazette_records` database count with an operator-supplied database-row baseline; it does **not** compare the database with the official portal's listing total. Do not pass the portal's `totalRecords=12015` value to this option. A baseline mismatch is a warning, not proof of data loss or source completeness. See [the operations runbook](docs/OPERATIONS_RUNBOOK.md).

## Research features

- Search and filter current official Gazette listings.
- Browse the indexed metadata archive and stable Gazette detail pages.
- Open the official PDF in the in-app reader; navigate, zoom, select text and search locally within the open document. All document navigation stays on Gazette Desk.
- Compare listing metadata with readable first-page PDF evidence and flag potential discrepancies without silently changing source values or inferring legal effect.
- Scanned-PDF OCR is out of scope; scanned pages without selectable text require manual verification.
- Preserve source identity and provenance in citations and saved local bookmarks, including the official PDF URL as plain text.
- Preview PDFs through a same-origin endpoint restricted to official Sikkim Gazette URLs, with byte-range validation, redirect controls and a response-size cap.
- Use System, Light and Dark appearance modes.

The official portal also exposes a separate Old Durbar Gazette Notification page. Its form and year/month filters are visible, but the initial grid and sampled filter requests returned “No Record found” during the 22 December 2026 review. It is not yet a verified data source for ingestion. Do not confuse it with the separately described Sikkim State Archives' physical Durbar-period holdings; access to those records is permission-based.

The app is an independent research interface, not an official Government of Sikkim website. The original Gazette PDF is the primary source. Verify the complete original document before citing or relying on a record.

## Scheduled archive processing

The authenticated cron routes are `/api/cron/ingest` and `/api/cron/archive-documents`. The current implementation is bounded: ingestion processes up to 25 metadata pages per invocation and PDF fingerprinting processes up to 100 official PDFs per invocation, each within a shared 50-second work budget and a 60-second function limit. Actual throughput depends on upstream response times and document sizes. Both routes require the configured `CRON_SECRET`; never read, copy, expose, log or manually disclose its value.

The Vercel Schedules configuration in `vercel.json` runs metadata ingestion twice daily (`0 2,14 * * *`, nominally 02:00 and 14:00 UTC / 07:30 and 19:30 IST) and PDF fingerprinting every six hours (`0 */6 * * *`, nominally 00:00, 06:00, 12:00 and 18:00 UTC). On Vercel Hobby, scheduled delivery has a 15-minute jitter window. Each path explicitly uses GET and both routes retain their `CRON_SECRET` authorization check. The increased metadata cadence is intended to advance the historical backfill while retaining the 25-page/50-second per-invocation bounds; verify actual scheduled executions and fresh read-only coverage audits before treating the higher throughput as operationally proven. A scheduled invocation is not evidence that the full historical backfill completed. Confirm run-ledger status, cursor progression, source count reconciliation and fingerprint coverage independently.

## Current operational caveats

- The 22 December 2026 unfiltered modern Gazette portal reported 12,015 listing rows across 1,202 pages. The production database then contained 3,290 metadata records (nominal 27.4% row-count comparison), with the ingestion cursor at page 334. This ratio is not an exact completeness measure because portal rows can repeat Gazette numbers and the archive has its own identity/validation rules.
- Historical metadata ingestion and PDF fingerprint coverage must not be called complete until reconciled against the official portal and the ingestion ledger.
- A successful `/api/ready` response proves database connectivity only.
- Backup/restore rehearsal, independent backup evidence, monitoring/alert ownership, independent security review, browser/device/accessibility QA and the public/restricted access decision remain release gates unless newer evidence is recorded.
- Archive and detail pages currently emit `noindex,nofollow` pending the access decision.

## Deployment policy

Vercel remains the sole hosting and production runtime platform; GitHub Pages is not a deployment target. GitHub Actions CI may run automatically for pull requests and pushes, but merging or pushing code is not permission to publish. Production deployments must occur only after an explicit request from the project owner. Keep the Vercel project-level deployment gate and preview restrictions in place; do not remove them during routine implementation. Preserve both scheduled archive-processing entries in `vercel.json`.

## Project documents

- [Self-contained application and performance policy](docs/SELF-CONTAINED-PERFORMANCE.md)
- [Implementation roadmap](ROADMAP.md)
- [Implementation tracker](IMPLEMENTATION_TRACKER.md)
- [Operations and recovery runbook](docs/OPERATIONS_RUNBOOK.md)
- Official source: Sikkim Government Gazette portal, retrieved server-side by the application.
