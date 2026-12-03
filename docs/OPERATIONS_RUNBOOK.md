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

The persistent Gazette archive uses PostgreSQL. See [the database architecture and provider evaluation](docs/DATABASE_ARCHITECTURE.md) and the initial schema migration at `database/migrations/0001_initial.sql`. The typed Drizzle schema, initial SQL migration, lazy Neon adapter, validated archive-record mapper, bounded page-ingestion orchestrator, atomic listing upsert and verified PDF content-deduplication service are implemented. The Vercel Marketplace Neon project `neon-gazzete` is provisioned and connected to `gazette-desk`. On 3 December 2026, `database/migrations/0001_initial.sql` was applied to the production `main` branch after successful temporary-branch validation. All seven Gazette archive tables, 23 public indexes and 84 table constraints were verified. A transactional temporary-table INSERT/SELECT test passed and was rolled back. Existing `neon_auth` tables were preserved. The application continues to use the official portal as its source for ingestion; the archive remains empty until controlled ingestion is enabled.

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
- There is no persistent Gazette index, scheduled backfill, user account, or shared collection yet. These require a separate Vercel-compatible storage/provider decision.
- The fixture set includes real Excise portal captures for pages 1, 2, 3 and 20; Home Department page 1; State Acts/Ordinance classification results; an exact-date + Home Department result; and the portal's no-record response. A separate synthetic malformed-markup fixture tests short rows, blank rows, unsafe links and missing grids.
- Repeated-PDF detection currently covers the visible result page only; archive-wide canonical URL/content-hash deduplication requires the future indexed archive.
- The listing API retains 60-second shared caching with a 300-second stale-while-revalidate window and retries once for transient HTTP 429/5xx or fetch-level network failures. Retryable response bodies are cancelled first; validation failures, unexpected content types, oversized responses and timeouts are not retried. The live smoke command checks the production listing API for default, Excise, classification, page 2 and combined filters, verifies a strict HTTP 206 PDF byte-range response (including `Content-Range` and body-length consistency), and checks CSP plus baseline security headers. It can be run against another deployment by setting `GAZETTE_DESK_BASE_URL`.
- Cross-browser and physical Android/iOS accessibility/performance checks remain outstanding, including screen-reader navigation, PDF reader focus behavior, OCR worker startup, CDN failures, memory and accuracy. Full-document OCR beyond page 20 is not implemented.
- Baseline response headers are applied by the SvelteKit server hook: nosniff, frame denial, referrer policy, restricted permissions, same-origin resource policy, and HTTPS-only HSTS. A hash-based Content Security Policy is configured through SvelteKit. Runtime header verification, browser compatibility and an independent security audit remain outstanding. Local bookmark records are now checked against the official Gazette PDF allowlist before use.
- **Deployment note (3 December 2026):** PR #71 documentation merge is deployed in READY state at commit `076c0c8c9e4f2b8d5d2ab7cb13819ae5e6538ac1`. `/api/health` and `/api/ready` returned HTTP 200; unauthenticated `/api/cron/ingest` returned HTTP 401. Production `/api/gazettes` returned ten records on each of pages 1 and 2 with `hasNextPage: true`. These are listing/pagination checks, not archive writes. Neon counts remain zero; no authenticated ingestion was run. The configured secret was not read or exposed.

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

The daily Vercel Cron entry is declared in `vercel.json`. Neon is provisioned, the production migration is applied and `/api/ready` returns HTTP 200. Vercel lists `CRON_SECRET` as a sensitive Production variable; its value was not decrypted or inspected. The READY production deployment returns HTTP 401 to an unauthenticated request to `/api/cron/ingest`, confirming that the deployed route is enforcing authentication (the secret value and length have not been independently inspected). **No authenticated cron request or ingestion has been run; the archive remains empty.** The owner has approved one controlled test limited to a single portal page (the implementation processes at most ten records per invocation). The test has not yet been triggered: the available Vercel request action cannot attach the required bearer authorization header, and the production secret must not be decrypted, copied into another service, or exposed. Trigger the approved test only from a trusted environment that already has access to `CRON_SECRET`; then verify the run ledger, inserted/updated/failed counters, page cursor, source-PDF retrieval and SHA-256 deduplication. Do not treat this approval as authorization for a full backfill or routine ingestion.

## Indexed Gazette archive

The indexed research workspace is available at `/archive`, with stable record pages under `/gazette/{id}`. It searches Gazette metadata and page-level extracted text, returns ranked snippets and matched PDF-page references, and can display evidenced relationships and copyable page-specific citations.

The archive is database-backed and intentionally displays an unavailable state until an authorized PostgreSQL database has been provisioned and `database/migrations/0001_initial.sql` has been applied. The live portal search on the home page remains available independently. Archive and detail routes currently emit `noindex,nofollow` until the product owner approves the public/restricted access model.


## Readiness endpoint

`GET /api/ready` executes a minimal database query and returns only `{"status":"ok"}` when the database is reachable or `{"status":"unavailable"}` with HTTP 503 when it is not. It does not disclose connection details. This checks database connectivity only; it does not prove that the Gazette archive has been populated or that scheduled ingestion is working.


## Backup, restore and monitoring readiness — 3 December 2026

### Verified state

- Production Neon connectivity is verified by `/api/ready`; this is a connectivity check, not a backup or recoverability check.
- The production Gazette schema is migrated and verified. The four ingestion/archive tables currently contain zero rows; no Gazette backfill has been run.
- No backup artifact, external backup destination, restore rehearsal, recovery-point objective (RPO), or recovery-time objective (RTO) has been verified. Do not describe the database as backed up or recoverable until those checks are complete.
- The production cron route rejects unauthenticated requests. The approved one-page ingestion test remains pending a trusted authenticated execution path; the secret must never be copied into logs, a URL, a PR, or another service.

### Backup policy to approve before ingestion grows

1. Confirm the Neon plan's actual automated backup / point-in-time restore coverage and retention in the Neon console. Record the plan, retention window, restore granularity and any charges; do not infer these from generic product pages.
2. Select an independent, encrypted backup destination and an owner authorized to access it. Do not store database dumps in this repository, public GitHub artifacts, or an unapproved personal account.
3. Define and approve RPO, RTO, retention, encryption/key custody, access control and deletion requirements before enabling routine ingestion or public release.
4. If logical exports are adopted, use a least-privilege database role and a secure transfer path. Keep credentials out of command history and logs; verify the dump exit code and a cryptographic checksum, and restrict artifact access.
5. Keep the official Gazette portal and PDFs as the primary source of truth. A database backup protects the research index and provenance metadata; it does not replace preserving the original government source documents.

### Safe restore rehearsal

1. Create an isolated Neon branch or separate non-production database from a verified backup. Never restore over production for a rehearsal.
2. Restore using the documented provider-supported procedure and record the source backup timestamp and restore point.
3. Verify all seven Gazette tables, indexes, constraints, migration version, row counts, foreign-key integrity and representative record/document SHA-256 relationships.
4. Run application read-only search/detail checks and `/api/ready` against the isolated target. Confirm that the restored environment cannot invoke production ingestion or send production notifications.
5. Record elapsed restore time, data-loss window, errors and evidence. Obtain owner sign-off; repeat after material schema or provider changes.
6. Remove the temporary branch only after evidence is captured and confirm production remains unchanged.

### Monitoring and alert ownership

- Monitor application liveness (`/api/health`) separately from database readiness (`/api/ready`). A successful readiness check does not prove ingestion or archive completeness.
- For each scheduled ingestion, record whether a run occurred, run status, page cursor, inserted/updated/failed counts, last successful timestamp and retryable failures. Alert on a missed expected run, repeated failures, a stuck cursor, unexpected zero/abnormal throughput after activation, or database unavailability.
- Never log `CRON_SECRET`, `DATABASE_URL`, authorization headers, or raw credentials. Keep logs to run identifiers, safe counters and redacted error categories.
- Assign a named operational owner and backup owner, define alert destination and response hours, and document escalation before production sign-off. These ownership/alert integrations are not yet configured or verified.
- Review Neon compute/storage/transfer usage and Vercel function/cron usage against the selected plan. Set spend alerts or budgets where supported; investigate growth before increasing ingestion frequency.

### Current release gate

Backup coverage, independent backup storage, restore rehearsal, retention/RPO/RTO approval, alert ownership and spend controls remain **not verified**. No production backup or restore was initiated by this implementation. Keep routine ingestion and full backfill gated until the owner approves these controls.


## Live backup and monitoring assessment — 3 December 2026

The following facts were checked against the connected Neon and Vercel project APIs on 3 December 2026. They describe the current account/project configuration, not a general guarantee for every Neon plan.

### Neon recovery configuration observed

- The linked Neon organization reports the `free_v3` subscription. The production project `neon-gazzete` is in `aws-us-east-1` and currently reports `history_retention_seconds = 21600` (six hours).
- The production `main` branch is READY and protected from deletion by its Vercel production-branch restriction, but its Neon branch record currently reports `protected = false`. These are separate controls; do not assume branch protection is enabled.
- The production branch has no automatic snapshot schedule configured, and the project currently has no listed manual snapshots.
- Therefore, six-hour history retention is the only observed point-in-time history window; it is not an independently stored backup and does not establish a tested restore. No independent backup destination or restore rehearsal is configured.
- No changes were made to the Neon plan, history retention, branch protection or snapshot schedule. Do not enable scheduled snapshots or change plan settings until expected retention, cost and account authorization are reviewed.

### Vercel live checks observed

- Production `/api/health`: HTTP 200, `{"status":"ok"}`.
- Production `/api/ready`: HTTP 200, `{"status":"ok"}`; this confirms database connectivity only.
- Production unauthenticated `/api/cron/ingest`: HTTP 401, `{"error":"Unauthorized."}`; the auth gate remains active.
- Vercel runtime error aggregation for the preceding 24 hours reported no runtime errors. The 30-minute runtime-log query returned no logs; this is not proof that no requests or scheduled jobs occurred.
- The connected Vercel project is on Hobby. Its runtime-log retention is limited to one hour; longer runtime-log queries are rejected. Do not interpret an unavailable historical log window as a clean run.

### Operational implications

- A recurring snapshot policy and an isolated restore rehearsal remain open. The account API exposes manual and scheduled snapshot controls, but no snapshot was created and no restore branch was generated during this assessment.
- The observed free plan's six-hour history window may be insufficient for the eventual approved recovery objectives. Decide the acceptable RPO/RTO and compare plan/cost options before changing it.
- Monitoring should rely on durable application-level ingestion run records and an external alert destination rather than short-retention runtime logs alone. Keep the cron ledger as the source of truth for run status once ingestion is enabled.
- No authenticated ingestion was performed; the approved one-page test remains pending a trusted environment that already has access to the production secret. No credentials were read or exposed.


## Isolated Neon ingestion integration tests

The optional integration suite in `tests/ingestion-database.integration.test.js` exercises PostgreSQL behavior that unit tests cannot prove: competing claims, stale-lease fencing, partial ledger failure/retry, replay-safe counters and terminal-run protection.

Run it only against a disposable Neon branch cloned from the application schema. Never point this suite at the production branch or a database containing user data.

1. Create a temporary Neon branch from the current schema-bearing branch.
2. Obtain that branch's connection string from Neon and set it locally as `NEON_TEST_DATABASE_URL`. Do not commit the value, place it in a workflow file, or print it in logs.
3. Run `NEON_TEST_DATABASE_URL="$NEON_TEST_DATABASE_URL" node --test tests/ingestion-database.integration.test.js`.
4. Confirm all integration cases pass, then delete the temporary Neon branch.
5. The suite creates uniquely named `ingestion_runs` fixtures and deletes only those fixture runs in `finally` blocks. It never performs broad table cleanup.

The ordinary `npm test` run safely skips this optional suite when `NEON_TEST_DATABASE_URL` is absent. The standard CI job therefore does not require a database credential. A live Neon integration pass must be recorded separately from the standard CI result.
