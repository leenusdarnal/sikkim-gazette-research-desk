# Gazette Desk

A SvelteKit 3 research interface for discovering Sikkim Government Gazette records from the official portal.

## Platform

The application is built and deployed on Vercel:

- SvelteKit 3 with Svelte 5 and TypeScript
- Vercel adapter and Vercel Functions for server-side routes
- Vercel deployments, previews, build logs and environment configuration
- Vercel Functions for the listing API and PDF proxy
- Vercel-native/Marketplace storage only after persistence requirements, cost and recovery are approved

## Archive architecture

The persistent Gazette archive uses Neon PostgreSQL through the Drizzle serverless adapter. See [the database architecture and provider evaluation](docs/DATABASE_ARCHITECTURE.md) and the initial schema migration at `database/migrations/0001_initial.sql`. The approved archive stores Gazette listing metadata, official PDF URLs, SHA-256 fingerprints, file sizes and provenance links only. It does not download PDFs into database storage or extract/index PDF text on the server. The official portal and linked PDFs remain the sources of record.

## Requirements

- Node.js 22.17.x
- npm

## Development

Use Node.js 22.17.x and a lockfile-backed install:

```sh
npm ci
npm run dev
```

## Verification

```sh
npm run check
npm run lint
npm test
npm run build
npm run smoke:live
```

## Current research features

- Search the official Gazette listing using department, classification, date, keyword and page filters.
- Preserve portal listing metadata and the original source link; do not treat a listing title as a substitute for the PDF.
- Open an official Gazette PDF in the in-app reader, navigate pages, zoom, extract selectable text and search by page.
- Compare Gazette number, date and department in the portal listing with readable first-page PDF evidence when the in-app reader opens; preserve both sources and flag potential discrepancies. If the masthead is absent from selectable text, use a guarded S.G.P.G. footer fallback.
- Flag an exact PDF URL reused by multiple rows on the current results page without merging or deleting any portal row.
- Save distinct Gazette listings independently even when they share the same PDF URL. Locally stored bookmark data is revalidated against the official Gazette PDF allowlist when restored, and the source listing is pinned to the official portal.
- Quarantine a verified incorrect Gazette PDF attachment while retaining the portal listing row and showing the PDF's actual department.
- Keep the ten most recent searches locally on the current device and replay or clear that history.
- Apply baseline browser security headers across server responses.
- Copy a source citation from the PDF reader with the current page reference when a page is loaded; retain the original PDF URL in the citation. Save up to 200 records locally in the current browser profile.
- Preview PDFs through a same-origin endpoint restricted to official Sikkim Gazette URLs, with requested/upstream byte-range consistency checks, response-body length validation, a 25 MB hard body cap, and cancellation of rejected and followed-redirect response bodies.
- Switch between System, Light and Dark appearance modes.
- Expose saved/recent counts and search result-count changes to assistive technology; label the rendered PDF page canvas as an image.

The portal currently renders a `NaN` last-page marker. Gazette Desk therefore uses the observed ten-row page size to expose a conservative next-page signal; it does not display an invented total page count.

During production verification on 2 December 2026, two source mismatches were identified. Gazette No. 384 was listed as 27 Nov 2026 while its PDF header showed 10 Aug 2026. Gazette No. 347 was listed under Excise Department on 22 Aug 2025, but the linked PDF header identifies Gazette No. 347 dated 16 Aug 2008 and Land Revenue and Disaster Management Department. Gazette Desk flags these as potential metadata/attachment discrepancies; it does not determine legal issue date or effect. Verify the complete original document and issuing record.

## Known limitations

- Scanned/image-only PDFs are detected by very low selectable text. The in-app reader offers opt-in first-page OCR for metadata comparison and bounded multi-page OCR for text search (scanned pages among the first 20 pages). Multi-page OCR processes only scanned pages among the first 20 pages, caps each temporary canvas at 2.5 million pixels, and runs in a browser worker; the PDF itself is not uploaded. The Tesseract.js 7.0.0 browser module, worker and WASM core are pinned; English trained data uses the 4.0.0 dataset path. OCR accuracy, CDN loading, cancellation and memory use still need real-browser/device verification; pages after page 20 are not OCR-indexed. A hash-based Content Security Policy is configured through SvelteKit. It restricts scripts to the application and the pinned OCR CDN, disallows objects and framing, and explicitly permits the PDF.js/Tesseract worker paths. Runtime header verification and browser compatibility testing remain release gates; inline styles are currently allowed for the viewer's dynamic canvas/progress sizing.
- Text extraction is bounded to 200 pages or 1 million characters per PDF session.
- Bookmarks are local to a browser/device; they are not synchronized.
- The metadata-only indexed archive is deployed and connected to Neon. Production currently contains 80 Gazette metadata records, one SHA-256 PDF fingerprint and one primary-PDF link; 79 records still need PDF fingerprints. The daily ingestion cursor is at page 9 and the historical metadata backfill is not yet confirmed complete. PDF bytes are fetched transiently for verification and hashing, then discarded. Server-side PDF text extraction, page-text tables and extraction cron jobs were removed by the metadata-only architecture decision. PDF text extraction and OCR available in the browser-based reader remain local, user-initiated features. No user account or shared collection is enabled.
- The fixture set includes real Excise portal captures for pages 1, 2, 3 and 20; Home Department page 1; State Acts/Ordinance classification results; an exact-date + Home Department result; and the portal's no-record response. A separate synthetic malformed-markup fixture tests short rows, blank rows, unsafe links and missing grids.
- Repeated-PDF detection currently covers the visible result page only; archive-wide canonical URL/content-hash deduplication requires the future indexed archive.
- The listing API retains 60-second shared caching with a 300-second stale-while-revalidate window and retries once for transient HTTP 429/5xx or fetch-level network failures. Retryable response bodies are cancelled first; validation failures, unexpected content types, oversized responses and timeouts are not retried. The live smoke command checks the production listing API for default, Excise, classification, page 2 and combined filters, verifies a strict HTTP 206 PDF byte-range response (including `Content-Range` and body-length consistency), and checks CSP plus baseline security headers. It can be run against another deployment by setting `GAZETTE_DESK_BASE_URL`.
- Cross-browser and physical Android/iOS accessibility/performance checks remain outstanding, including screen-reader navigation, PDF reader focus behavior, OCR worker startup, CDN failures, memory and accuracy. Full-document OCR beyond page 20 is not implemented.
- Baseline response headers are applied by the SvelteKit server hook: nosniff, frame denial, referrer policy, restricted permissions, same-origin resource policy, and HTTPS-only HSTS. A hash-based Content Security Policy is configured through SvelteKit. Runtime header verification, browser compatibility and an independent security audit remain outstanding. Local bookmark records are now checked against the official Gazette PDF allowlist before use.
- **Deployment note (9 December 2026):** PR #93 (bounded three-PDF fingerprint batch) is merged at `54f940f62437d8d62627a706e7fbfa92642b83d3`. Post-merge GitHub Actions run #672 passed dependency installation, Svelte checks, Prettier, tests and production build. Vercel production deployment `dpl_4pgaYdABGwYs2sno5apkheSetGe4` is READY. The production homepage and `/archive` returned HTTP 200; `/api/health` and `/api/ready` returned HTTP 200; unauthenticated fingerprint cron access returned HTTP 401. The authenticated cron was not manually invoked.

## Project planning

- [Implementation roadmap](ROADMAP.md) — phased delivery order, dependencies and release gates.
- [Implementation tracker](IMPLEMENTATION_TRACKER.md) — stable task IDs and repository-visible status.
- [Operations and recovery runbook](docs/OPERATIONS_RUNBOOK.md) — database activation, scheduled ingestion, backup/restore, incident response and release checks.
- The editable tracker workbook is maintained as a project working file and should be kept in sync with the task IDs above.

## Source

Official Gazette portal: https://www.sikkim.gov.in/mygovernment/gazettes

The application is an independent research interface and is not an official Government of Sikkim website. The original Gazette PDF is the primary source. Portal listing metadata may be incomplete or inconsistent with the linked PDF; verify the document itself before citing or relying on it.

## Roadmap

1. Harden portal parsing against upstream markup changes and add fixture-based tests.
2. Verify Gazette metadata against extracted PDF text; flag mismatches for review.
3. Add PDF preview, text extraction and OCR fallback for scanned documents.
4. Build incremental Gazette indexing and full-text search using Vercel-compatible services.
5. Add source provenance, duplicate detection, saved records and export.
6. Add accessibility, mobile and cross-browser end-to-end tests.

## Scheduled archive ingestion

The authenticated ingestion endpoint is `/api/cron/ingest`. It processes **one bounded portal page per invocation**, persists run progress and can resume from the saved page cursor. It requires a Vercel environment variable named `CRON_SECRET` containing at least 32 characters. The route rejects missing secrets and unauthorized requests, and returns a generic service error if `DATABASE_URL` or the archive tables are unavailable.

The daily Vercel Cron entries are declared in `vercel.json`: metadata ingestion at 02:00 UTC (07:30 IST) and PDF fingerprinting at 03:00 UTC (08:30 IST). Each ingestion invocation processes one bounded portal page (at most ten rows) and resumes from its saved cursor. Each fingerprint invocation verifies and hashes up to three official PDFs sequentially within a shared 50-second budget under the 60-second function limit. Both routes require the configured `CRON_SECRET`; never read, copy, expose or log its value. At the latest read-only database audit (9 December 2026), the ingestion run ledger showed cursor page 9, 80 records seen/inserted and zero failures. This is not yet proof that the source has no later pages or that the historical backfill is complete.

## Indexed Gazette archive

The indexed research workspace is available at `/archive`, with stable record pages under `/gazette/{id}`. It searches Gazette metadata (Gazette number, title, department, classification and listed date) and links directly to the original official PDF. It does not index PDF text or return extracted page snippets. PDF inspection, text selection/search, metadata comparison and optional OCR happen in the user's browser when they open a source document.

The archive is database-backed and connected to the production Neon database; `/api/ready` currently confirms database connectivity. The live portal search on the home page remains available independently. Archive and detail routes emit `noindex,nofollow` pending the product owner's public/restricted access decision.


## Readiness endpoint

`GET /api/ready` executes a minimal database query and returns only `{"status":"ok"}` when the database is reachable or `{"status":"unavailable"}` with HTTP 503 when it is not. It does not disclose connection details. This checks database connectivity only; it does not prove that the Gazette archive has been populated or that scheduled ingestion is working.


## Metadata-only PDF fingerprinting

The authenticated `/api/cron/archive-documents` endpoint selects the next Gazette record without a primary PDF link, validates the official PDF URL and response, enforces the shared 25 MB response cap, calculates SHA-256 and records the file size and source URL. It processes at most three PDFs sequentially per invocation and discards the PDF bytes after hashing. Duplicate PDF content reuses the existing source-document identity while linking it to the Gazette record. No PDF binaries, extracted text or page OCR output are stored in Neon.
