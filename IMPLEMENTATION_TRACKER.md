# Gazette Desk — Implementation Tracker

**Snapshot:** 9 December 2026  
**Task count:** 46  
**Completed:** 18 · **In progress:** 14 · **Needs verification:** 7 · **Decision needed:** 3 · **Not started:** 4 · **Blocked:** 0

Use this file as the repository-visible status register. The downloadable workbook provides the fuller acceptance criteria, owner and estimate fields, dashboard formulas and editable dropdowns. Keep task IDs stable across this file, workbook, commits, PRs and future issues.

## Metadata-only archive checkpoint — 9 December 2026

- **Architecture decision:** the persistent Gazette archive indexes metadata only. Retain official listing/PDF URLs, SHA-256, file size and provenance links. Do not store PDF binaries, extracted page text or OCR output in Neon. Earlier tracker entries describing server-side extraction and page-text indexing are historical implementation notes and are superseded by this decision.
- **PR #93:** merged at `54f940f62437d8d62627a706e7fbfa92642b83d3`; bounded fingerprint processing increased to up to three official PDFs per invocation with a shared 50-second budget.
- **Validation:** post-merge GitHub Actions run #672 passed `npm ci`, `npm run check`, `npm run lint`, `npm test` and `npm run build`. Vercel production deployment `dpl_4pgaYdABGwYs2sno5apkheSetGe4` is READY.
- **Production smoke:** homepage and `/archive` returned HTTP 200; `/api/health` and `/api/ready` returned HTTP 200; unauthenticated `/api/cron/archive-documents` returned HTTP 401. No authenticated cron was manually invoked.
- **Neon read-only audit:** 80 Gazette records; 1 source-document fingerprint; 1 primary-PDF relationship; 79 records without a primary-PDF link. The latest ingestion ledger row has cursor page 9, 80 records seen/inserted, zero failures and no finish timestamp. Do not mark historical backfill or fingerprint coverage complete.
- **Next verification:** inspect the scheduled 10 December 2026 metadata ingestion (07:30 IST) and fingerprint job (08:30 IST); verify cursor progression, final-page detection, SHA-256 coverage and idempotent links. Keep the production secret protected.
- **Outstanding release evidence:** real browser and physical Android/iOS QA, screen-reader/WCAG review, CSP/worker checks, independent security review, backup/restore rehearsal, monitoring/alert ownership and public/restricted access decision.


## Continued UI polish — 3 December 2026

- **Feature branch:** `feat/gazette-search-improvements`; changes are intentionally kept off `main`.
- **Commit `61fc87f`:** added a persistent System / Light / Dark appearance control to the shared archive and Gazette-detail header. The preference is stored locally and follows system theme changes when System is selected.
- **Commit `993d151`:** clarified that the homepage search queries current official-portal listings, while the Indexed archive provides extracted full-text search and page-level references. Replaced the plain initial loading message with responsive result skeletons.
- **Commit `8130b13`:** made the skeleton animation respect `prefers-reduced-motion` and exposed the results region's loading state with `aria-busy`.
- **Commit `78d9a42`:** moved the primary **Search archive** action outside the collapsible filter panel so it remains visible on narrow screens; clarified that filters are optional refinements and renamed the reset action to **Clear all**.
- **Commit `f6cc84a`:** enlarged the Gazette detail breadcrumb and page-level source/citation controls to consistent touch targets and constrained extracted text to a more readable line width.
- **Commit `a758da8`:** reorganised the PDF viewer’s page/zoom toolbar groups so they can wrap independently on narrow screens, added accessible group labels, and increased the size of zoom and extraction controls.
- **Commit `b1d8f6b`:** aligned the Next-page control with the enlarged Previous-page touch target.
- **Commit `d1bf2ef`:** added clear next steps to the archive's empty and unavailable states, linking users to reset the indexed search or open live official-portal search.
- **Commit `295db4e`:** improved archive result cards with clearer Gazette number/date metadata, department/classification chips, more prominent matched-page indicators, a more readable excerpt panel, and stronger primary/secondary actions.
- **Commit `43e16ab`:** improved the PDF extracted-text search workspace with an accessible live match count, a clear-search action, an explicit no-match explanation, and more visible keyboard focus on page-result controls.
- **Latest branch validation:** Vercel still reports `failure` with the build-rate-limit upgrade URL; no preview is available. GitHub reports no push-triggered Actions run for the latest PDF text-search workspace commit, so automated validation remains unverified.
- **Current validation:** GitHub reports no push-triggered Actions run for commit `f6cc84a`; the Vercel status is `failure` with the build-rate-limit upgrade URL. No successful preview is available, and no manual deployment was requested or initiated. Do not mark CI or visual QA complete.
- **Deployment gate (owner instruction):** do not deploy to GitHub Pages. Do not request or trigger Vercel preview/production deployments while the usage limit is exhausted. Perform visual QA only after the Vercel limit resets and the owner is ready to inspect the UI.
- **Validation status:** the GitHub Actions connector has not reported a workflow run for these three latest feature-branch commits. No green CI claim is made. The Vercel preview attempt reported on the earlier theme commit failed; no successful preview is available. Run source checks and browser/device QA when the deployment gate is lifted.
- **Next UI tasks:** refine Gazette result-card hierarchy and empty/loading states, review PDF reader toolbar and keyboard focus at narrow widths, harmonise remaining archive/detail spacing, and complete contrast/reduced-motion checks without changing search, archive, PDF, or database behavior.

## UI polish and deployment quota gate — 3 December 2026

- **PR #82 (merged as `5d964c9a`):** added a consistent responsive navigation header and footer to the indexed archive and Gazette detail pages, plus skip-to-content links and focusable main landmarks. Existing archive queries, filters, sorting, snippets, page links and citations were retained.
- **PR #83 (merged as `d88cf23f`):** kept primary homepage navigation visible on narrow screens in a horizontally scrollable row; adjusted PDF reader header actions to wrap at narrow widths; gave the mobile PDF preview and text-search workspace explicit, independently scrollable rows while retaining the desktop two-column layout. Added responsive UI regression tests.
- **PR #83 automated validation:** GitHub Actions run [#47146855735](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47146855735) passed `npm run check`, `npm run lint`, `npm test` (207 tests: 202 passed, 0 failed, 5 skipped) and `npm run build`. This confirms automated source/build checks, not rendered browser or physical-device behavior.
- **PR #81:** closed without merging at the owner's request. Its extraction-readiness test changes were not merged; the production migration/extraction operation remains a separately gated task.
- **Deployment constraint:** Vercel rejected the PR preview with `api-deployments-free-per-day` (over 100 deployments; retry after the 24-hour quota window). Manual production deployment is also unavailable under this quota. No deployment was initiated from this workflow and no production data or settings were changed.
- **Verification still open:** after the quota resets and a deployment is available, perform real-browser checks at narrow mobile, tablet and desktop widths (including 390, 768 and 1440 CSS pixels); verify live Gazette search, filters, pagination, indexed archive search, Gazette detail page links/citations, PDF page navigation, text search, OCR, keyboard focus, dark/light themes and touch targets. Include at least one physical Android device and screen-reader checks. Keep GD-006, GD-202, GD-503 and GD-504 in their current verification states until evidence is recorded.


## Live Neon migration verification — 3 December 2026

- **GD-301 — provider selected and provisioned:** the Vercel Marketplace Neon project `neon-gazzete` (project `green-rain-40783204`) is connected to `gazette-desk`. Its default `main` branch is PostgreSQL 18.7 in `aws-us-east-1` (US East). The application uses the existing Neon serverless/Drizzle adapter; no provider switch was made.
- **Migration 0001 applied to production:** `database/migrations/0001_initial.sql` was first applied to a temporary Neon branch and verified, then applied to the production `main` branch. Neon confirmed the migration was applied and removed the temporary branch.
- **Schema verification:** all seven Gazette tables exist in `public` (`gazette_records`, `source_documents`, `gazette_record_documents`, `gazette_pages`, `ingestion_runs`, `ingestion_run_records`, `gazette_relations`). Verification found 23 public indexes and 84 table constraints. Existing `neon_auth` tables were preserved.
- **Database read/write verification:** a transactional temporary-table INSERT and SELECT returned the expected `write-ok` value; the transaction was rolled back, leaving no test data. The production `/api/ready` endpoint returned HTTP 200 with `{"status":"ok"}`.
- **Ingestion remains gated:** Vercel lists a sensitive Production `CRON_SECRET`; its value was not decrypted or inspected. The production `/api/cron/ingest` route returns HTTP 401 without credentials. The owner has approved one controlled, bounded ingestion test (one portal page; implementation caps each invocation at 10 records). The test has not yet been triggered because the available Vercel request action cannot attach the required bearer header. No ingestion data has been written; the archive remains empty. Do not broaden this approval into a full backfill.
- **Production deployment:** PR #70 merged as `def6d194`; the GitHub integration automatically deployed it to Vercel and the deployment is READY. `/api/health` and `/api/ready` returned HTTP 200; unauthenticated `/api/cron/ingest` returned HTTP 401. GitHub Actions main push run #422 passed.
- **Live portal verification (3 December 2026):** production `/api/gazettes` returned ten records on each of pages 1 and 2, with `hasNextPage: true`. This verifies the listing endpoint and pagination only; it does not write to Neon.
- **Latest production deployment:** Vercel reports READY for commit `076c0c8c9e4f2b8d5d2ab7cb13819ae5e6538ac1` (PR #71 documentation merge). The alias `gazette-desk.vercel.app` is attached. The production cron schedule is `0 2 * * *` UTC (07:30 IST).
- **Outstanding:** trigger the already-approved one-page authenticated test through a trusted environment that can use the configured secret without exposing it; verify persisted records, PDF hash/deduplication, run ledger/counters/cursor and retry behavior; observe an actual scheduled Cron execution; complete backup/restore, monitoring ownership and browser/device QA. Current Neon counts remain zero.

## Phase 5 operational readiness — implementation in progress

- **PR #68 (merged as `5e529e2e`):** added a database readiness evaluator and an operations/recovery runbook. The runbook documents approved database setup, migration application, secret handling, scheduled ingestion checks, backup/restore examples, incident response and release acceptance. No live database, backup or restore rehearsal was performed.
- **PR #69 (merged as `1dfd4889`):** separated application liveness from database readiness. `GET /api/health` now remains a lightweight application liveness check; `GET /api/ready` performs a minimal PostgreSQL `SELECT 1` and returns only `ok` or `unavailable` without exposing connection details. CI passed on PR #69 in [run #46941941290](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/46941941290).
- **GD-603:** the operational runbook now reflects the live Neon migration and READY deployment. Database provisioning and production deployment are complete; scheduled-ingestion execution, backup/restore rehearsal, monitoring ownership and operational sign-off remain open.

## Latest implementation — 2 December 2026 (continued)

- **PR #67 (merged as `1775c954` on 2 December 2026) — indexed archive search and Gazette detail pages:** adds bounded archive search parameters; PostgreSQL full-text search across metadata and page-level extracted text; ranked snippets, matched-page references, department/classification/date filters and server-side pagination; a stable Gazette detail route with metadata, page-linked extracted text, canonical source-PDF links and evidenced relationships; safe snippet highlighting; removable active-filter chips; distinct filtered-empty states; and copyable Gazette/page citations. The final formatted source, including the HTTPS evidence-link guard, passed `npm run check`, `npm run lint`, `npm test` and `npm run build` in [run #46938003069](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/46938003069). The PR also received a green standard CI run. These are implementation and automated test results, not live PostgreSQL or production-browser verification.
- **Archive activation remains gated:** PostgreSQL is provisioned and migrated; production `/api/ready` returns HTTP 200. The archive search/detail screens can now connect to the database but will have no Gazette results until a controlled ingestion is performed. The owner has approved a single bounded one-page test; it still requires a secure authenticated trigger and post-run verification.
- **Remaining evidence gaps:** real Chromium/Firefox/Safari and physical Android/iOS testing; OCR accuracy on representative scanned Gazettes; manual screen-reader and WCAG 2.2 AA review; independent SSRF/XSS/security audit; runtime CSP and worker compatibility; mobile performance/memory; production smoke tests; monitoring and backup/restore verification. No production deployment has been initiated.

## Latest implementation — 2 December 2026

- **PR #64 (merged):** repaired three Prettier failures affecting the PDF viewer and OCR limits. Standard `main` CI passed after merge.
- **PR #65 (merged):** added abortable/stale-response-safe Gazette searches; preserves previous results while refreshing and only changes the displayed page after a successful response; adds sort modes for the currently loaded portal page (newest, oldest, number and title) with URL state; adds safe term highlighting in PDF search snippets. Standard `main` CI passed in run [46933841540](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/46933841540). This is not archive-wide database sorting.
- **PR #66 (merged) — protected resumable ingestion:** adds a fail-closed bearer-authenticated `/api/cron/ingest` route, one-page-per-invocation portal ingestion using the existing validated listing parser, a Postgres active-run lock, resumable page cursor, a per-run record ledger, inserted/updated/failure counters, retryable transient invocation errors, a daily Vercel Cron declaration, and README setup instructions. The branch passed `npm ci`, `npm run check`, `npm run lint`, `npm test` and `npm run build` in run [46934637551](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/46934637551).
- **Production activation:** Neon is provisioned, the migration is applied, and the production cron route returns 401 when called without credentials. The secret was not inspected. No authenticated ingestion data has been loaded; the first bounded page and its persistence/idempotency checks remain outstanding.
- **Cross-cutting verification remains open:** live Chromium/Firefox/Safari and physical Android/iOS checks, OCR accuracy on representative scanned Gazette PDFs, assistive-technology/WCAG 2.2 AA audit, independent security review, mobile performance/memory, production runtime headers/CSP checks, backup/restore, monitoring and production smoke QA.

## 2 December 2026 implementation notes

## CI repair — 2 December 2026

- **PR #64 (merged):** restored Prettier formatting in `src/lib/components/GazettePdfViewer.svelte`, `src/lib/ocr-limits.js` and `tests/ocr-limits.test.js`. The repeated CI failure was caused by these three files failing `prettier --check`; Svelte diagnostics had passed.
- **Full validation:** a temporary GitHub Actions validation run completed successfully on the repaired source: `npm ci`, `npm run check`, `npm run lint`, `npm test` and `npm run build` all passed. Temporary formatter/validation workflows were removed before merging. Vercel deployment remains blocked by its daily build-rate limit; no production deployment was initiated.
- **Post-merge evidence:** PR #64 is closed and merged as `f180dc6`; the repository has no open PRs. A separate standard `main` push CI run for the merge commit has not yet appeared, so retain that as a verification follow-up rather than claiming it passed.


Core application features were implemented in PRs #2–#20; subsequent release-hardening, reliability, accessibility and PDF-proxy improvements through PR #62 are merged into `main`:

- Pure Gazette HTML parser, calendar-safe date normalization, strict official PDF host/path validation, query bounds and graceful upstream failures.
- Real portal fixtures cover Excise pages 1/2/3/20, Home Department page 1, State Acts/Ordinance, an exact date + department filter, and the official no-record state. A separate synthetic fixture covers short/blank rows, unsafe/malformed URLs and missing grid markup.
- Pagination tests confirm ten-row continuation and a one-row final page; the portal's `NaN` last-page marker is not presented as a total.
- First-page metadata comparison checks Gazette number/date/department and normalizes leading zeroes in Gazette identifiers; the S.G.P.G. footer fallback takes precedence over older Gazette references inside the document body. Gazette No. 347 and No. 384 discrepancies have regression coverage.
- Opt-in first-page browser OCR uses pinned Tesseract.js 7.0.0 module/worker/core assets and English 4.0.0 trained data. Bounded multi-page OCR adds scanned-page text to search for pages 1–20 only, with a shared 2.5-million-pixel temporary-canvas cap for both first-page and multi-page OCR (PR #56). PR #57 further adjusts scaling against rounded canvas dimensions and adds regression tests for wide, tall and fractional page sizes. PR #58 preserves successfully recognized pages if a later page fails, so users can retry without losing completed OCR work. PR #59 bounds retained PDF text to one million characters and preserves combined warnings when both page and character limits apply. PR #60 stops processing subsequent pages as soon as the character budget is exactly exhausted. PR #61 isolates per-page OCR failures so other scanned pages can still be processed; failed pages remain eligible for retry. PR #62 centralizes PDF extraction limits and caps first-page metadata text to 100,000 characters. The PDF stays in the browser and is not uploaded. Real-browser/device accuracy, CDN and memory checks remain open.
- Result-card source guidance, current-page reused-PDF link warnings without merging portal rows, full-metadata bookmark identity, and ten device-local recent searches that can be replayed or cleared.
- Same-origin PDF proxy (25 MB cap, byte ranges, bounded official-host redirects) cancels rejected responses and followed redirect bodies; PDF.js reader, page-linked selectable-text extraction/search, local bookmarks and citation copy.
- Baseline server response headers: nosniff, frame denial, referrer policy, restricted permissions, same-origin resource policy and HTTPS-only HSTS. A hash-based SvelteKit CSP is configured for the inline theme bootstrap, pinned OCR CDN, PDF.js/Tesseract workers and required fetch origins. Runtime header verification is now included in the live smoke script but still needs a production run; browser compatibility checks remain open; inline styles are allowed for dynamic viewer sizing.
- PR #20 adds ten device-local replayable recent searches, bounded multi-page OCR, CSP configuration and rejected-upstream stream cancellation coverage. It also flags the verified Gazette No. 347 wrong-PDF attachment by exact URL; this is a targeted known-issue registry, not archive-wide automatic mismatch detection.
- **GD-403 implementation (branch `feat/page-specific-gazette-citations`):** the PDF reader's citation action now includes the currently displayed page when available and retains the original PDF URL. A pure citation builder has tests for page references, omitted/invalid page values and missing portal metadata. The feature does not assert that the portal metadata is legally authoritative.
- **GD-503 implementation (branch `fix/pdf-viewer-keyboard-accessibility`):** the PDF reader dialog now moves initial focus into the viewer, traps forward/reverse Tab navigation within the modal, restores focus to the invoking control on close, and scopes Escape/left/right keyboard handling to the dialog. Page-turn shortcuts ignore form controls, links, buttons and editable text. Pure keyboard-routing helpers have unit tests; this code change does not replace screen-reader, browser or WCAG verification.
- **PR #26 (GD-110):** listing API retries one time for transient HTTP 429/5xx responses and fetch-level network failures, cancels retryable response streams before retrying, and keeps per-attempt timeouts with bounded backoff. Validation errors, malformed content types, oversized responses and timeouts are not retried. Deterministic tests cover a 503-then-success response and a network-failure-then-success response. PR #26 CI passed Svelte diagnostics, Prettier, tests and the Vercel adapter build.
- **PR #29 (GD-503 implementation):** PDF reader modal focus containment/restoration and safer keyboard shortcuts were added with pure routing tests; this remains subject to browser, screen-reader and WCAG verification.
- **PR #30 (GD-403):** copied citations now include the current PDF page when available. A pure citation builder covers valid, missing and invalid page references and metadata fallbacks.
- **PR #31 (GD-203/GD-205 regression coverage):** page-aware PDF text matching, OCR/extracted-text merging and OCR confidence averaging are isolated into pure helpers with tests for page identity, per-page result bounds, whitespace, ordering, preservation of longer selectable text and invalid confidence values. The complete GitHub CI pipeline passed, including 99 tests. These automated tests do not replace real-PDF/browser/device checks.
- **Scanned-page detection improvement (branch `feat/scanned-pdf-detection`):** the existing sparse-selectable-text threshold is now a pure, tested OCR-candidate selector. It preserves one-based PDF page references, restricts candidates to the bounded OCR window, ignores malformed entries and keeps the distinction between a low-text page and a confirmed scanned page. Representative real Gazette benchmarking is still required before changing the heuristic or marking GD-204 complete.
- **PR #33 (GD-503):** first-page and multi-page OCR progress indicators now expose accessible progress-bar roles, labels, numeric values and text alternatives. Manual screen-reader/browser verification remains open.
- **PR #34 (GD-503):** the application now provides a keyboard skip link to main content; Saved Gazettes and Recent searches disclosures expose `aria-controls`/expanded state and accessible panel names, and their Close actions restore focus to the originating toggle. Automated CI passed Svelte diagnostics, Prettier, tests and the production adapter build; manual WCAG verification remains open.
- **PR #35 (GD-502 incremental hardening):** additional tests reject credentialed URLs, non-standard ports, encoded traversal/separator paths and oversized byte ranges, and confirm canonicalization strips query/fragment data. CI passed Svelte diagnostics, Prettier, the full test suite and the Vercel adapter build. This is regression coverage, not an independent security audit.
- **PR #36 (GD-204 incremental implementation):** sparse-selectable-text pages are now selected for OCR through a pure helper that preserves one-based page references and the bounded OCR window. Tests cover blank/sparse pages, malformed entries and configurable thresholds. Main CI passed; real scanned-Gazette accuracy and device benchmarking remain open.
- **Database foundation (branch `docs/neon-archive-foundation`):** provider evaluation recommends Neon through Vercel Marketplace for a $0 prototype, with Supabase as the Mumbai-region alternative. An initial Postgres SQL schema and archive architecture document are drafted. No database has been provisioned; owner authorization, `DATABASE_URL`, Neon adapter validation, migration execution and restore testing remain prerequisites.
- **PR #37 (GD-301/GD-302/GD-306 preparation):** added the Neon/Supabase provider evaluation, a first PostgreSQL archive migration and the no-PDF-mirroring decision. Neon remains a recommendation only; the Marketplace resource has not been provisioned. The migration has not yet been executed against a live PostgreSQL instance.
- **PR #38 (GD-404 hardening):** recent-search history now passes through a pure validator before localStorage replay or update. It strips unknown parameters, checks filter/date/query bounds, normalizes whitespace, removes duplicates, caps labels/history and resets replay to page one. CI passed; actual browser persistence/history verification remains open.
- **PR #39 (GD-302):** added the typed Drizzle PostgreSQL schema for Gazette listings, source documents, page-level text, ingestion runs and evidenced Gazette relationships, with full-text GIN indexes and schema/migration consistency tests. The schema design is complete; applying it to a live database and testing restore/connection behavior remain pending provisioning.
- **PR #40 (GD-301 adapter preparation):** added the pinned Neon serverless driver and a server-only lazy Drizzle adapter. `DATABASE_URL` is validated before client creation; no database request occurs until application code executes a query. CI passed Svelte diagnostics, Prettier, tests and the Vercel adapter build. No Neon resource has been provisioned or authorized yet.
- **PR #41 (GD-303 groundwork):** adds the pre-persistence Gazette normalizer. It revalidates official PDF URLs, pins source provenance to the official Gazette portal, converts validated portal dates to ISO while retaining the display value, and enforces metadata bounds. Distinct listings sharing a PDF remain separate.
- **PR #42 (GD-303 groundwork):** adds bounded sequential page processing, a next-page cursor, per-row validation/persistence failure isolation and a server-only Drizzle repository using an atomic identity-key upsert. Unit tests cover page limits, cursor progression, row-level failures and the upsert contract. Database-backed execution and persistent run checkpoints remain pending Neon provisioning and authorization.
- **PR #43 (GD-305):** adds canonical official PDF URL normalization and bounded SHA-256 hashing, sharing the same 25 MB limit as the reader proxy.
- **PR #44 (GD-305 implementation):** adds a server-only archive operation that retrieves the complete official PDF through the existing allowlisted proxy, verifies PDF content and header, computes its hash and links it to the Gazette record. Source documents are deduplicated by SHA-256; links are retry-safe. Unit tests cover PDF response validation and size limits. Live database execution remains unverified until Neon is provisioned.
- **Drizzle schema implementation (PR #39):** adds the pinned Drizzle ORM package, typed PostgreSQL table definitions, generated full-text vectors, GIN indexes, constraints and schema/migration alignment tests. Live migration execution and database connection tests remain pending provider authorization.
- **Neon connection adapter (branch `feat/neon-database-adapter`):** adds the server-only Neon HTTP driver, lazy Drizzle initialization and validation of `DATABASE_URL` without exposing credentials. The adapter remains unused until the owner authorizes the Vercel Marketplace integration and supplies the secret.
- **PR #39 (GD-302):** merged the pinned Drizzle ORM dependency, typed PostgreSQL archive schema and schema/migration consistency tests. Main CI passed; the SQL migration is still not executed against a live database.
- **Recent-search storage hardening (branch `fix/sanitize-recent-search-history`):** device-local history is being normalized through a pure validator that allowlists search parameters, enforces portal query/date bounds, removes duplicates, resets replay to page one and caps the history at ten entries. Automated malformed-storage and replay-normalization tests are included; actual browser storage and Back/Forward behavior still need device verification.
- Live production smoke matrix previously passed six checks: 44 listing records had allowlisted PDF URLs, and the PDF byte-range check returned HTTP 206 with a valid PDF signature and Content-Range.

- **PR #45 (GD-503):** saved Gazette and recent-search toggle names now include their current counts; result-count changes are announced through a polite, atomic status region. Regression tests cover the accessible names and live-region semantics. CI passed Svelte diagnostics, Prettier, tests and the Vercel adapter build. Manual screen-reader and browser verification remains open.
- **PR #46 (GD-503):** the rendered PDF canvas now exposes an explicit image role with a page-specific accessible name. A regression test verifies the semantics. CI passed Svelte diagnostics, Prettier, tests and the Vercel adapter build. Manual assistive-technology verification remains open.

- **PR #48 (GD-502 incremental hardening):** the PDF proxy now cancels the response body of each approved redirect before following its destination. A regression test confirms the redirect stream is released and the final PDF remains available. GitHub Actions passed Svelte diagnostics, Prettier, tests and the Vercel adapter build. This is incremental hardening, not an independent security audit.

- **PR #50 (GD-502 incremental hardening):** the PDF proxy now validates upstream HTTP 206 `Content-Range` values against the requested byte range and actual body length. Malformed, unsolicited and mismatched partial responses are rejected. Tests cover explicit, open-ended, suffix and clipped ranges, mismatched offsets and body lengths, and valid/invalid proxy responses. GitHub Actions passed Svelte diagnostics, Prettier, tests and the Vercel adapter build. This remains incremental hardening, not an independent security audit.

- **PR #52 (GD-502 incremental hardening):** the PDF proxy now derives the returned `Content-Length` from the actual buffered response bytes instead of trusting the upstream header. Regression coverage verifies a deliberately incorrect upstream length is not forwarded. Main CI passed.

- **PR #53 (GD-203/GD-205 text-integrity fix):** duplicate selectable-text entries for the same PDF page now retain the longest entry, preventing a shorter duplicate from replacing richer extracted text. Regression coverage checks both duplicate ordering and OCR preservation. Main CI passed in run [46914107918](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/46914107918).

- **PR #54 (GD-502 incremental hardening; merged):** the PDF proxy verifies the `%PDF-` signature for complete responses and sufficiently long initial byte-range responses, rejecting non-PDF content that is mislabeled as `application/pdf`. PR CI passed in run [46914725718](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/46914725718). The change is merged into `main` in commit `c1718f3`. This is incremental response validation, not an independent security audit.

**Deployment constraint:** latest `main` includes PR #62 merge commit `6a502ff` (following PRs #61–#56 and PR #55 tracker synchronisation). PR #56 received a successful Vercel preview, but no separate GitHub Actions workflow run was reported for the later PDF/OCR hardening PRs. PRs #57–#62 were merged at the user's direction while Vercel reported the account's daily deployment build-rate limit; this is an external deployment limit, not a reported application build failure. The latest `main` code is not confirmed live. Run full CI and production smoke QA after the limit resets; ask the user before production deployment. No manual production deployment was initiated.

**Release-smoke hardening (PR #23; 2 December 2026):** the smoke script now treats the PDF byte-range check as a strict contract: HTTP 206 is required, `Content-Range` must describe the requested initial byte window, and the returned body length must match that range. Runtime security checks now also verify `default-src`, `object-src`, `base-uri`, `form-action`, Permissions-Policy and Cross-Origin-Resource-Policy in addition to the existing CSP and header checks. PR #24 extracted the CSP-token and initial byte-range assertions into pure helpers and added unit tests for valid ranges, malformed ranges, body-length mismatches and exact CSP token matching. These checks are automated but still require execution against the newly deployed commit; no deployment is initiated.

**Security hardening (branch `fix/validate-local-gazette-bookmarks`):** locally stored bookmark records are now treated as untrusted input before they can be rendered or opened. Only allowlisted HTTPS Gazette PDF paths are retained, source listing URLs are reset to the official portal, metadata lengths are bounded, duplicates are removed and the local list remains capped at 200. Automated malicious-URL and malformed-storage tests are included. This does not replace a full SSRF/XSS/security audit.

**PR #32 (GD-502 incremental hardening):** browser-stored bookmarks are validated before they are rendered or opened. Only canonical HTTPS PDFs under the official Gazette upload path are accepted; arbitrary saved source URLs are replaced with the official portal URL. Bookmark metadata is bounded, duplicate identities are removed, and the 200-item cap is enforced. Automated tests cover malicious URL forms and malformed storage. This is not an independent security audit.

**OCR accessibility improvement (branch `a11y/ocr-progress-semantics`):** OCR progress indicators expose `progressbar` roles, labels, and current values for assistive technology. The full WCAG audit and manual screen-reader/browser testing remain required.

**Remaining evidence gaps:** real-browser and physical Android/iOS, Firefox/Safari QA for PDF reader, bookmarks, OCR/CDN behavior, accessibility/performance/memory; production execution of the strengthened CSP/security and strict PDF range smoke checks; independent security review (Semgrep scan is unavailable under the current connected plan); OCR beyond page 20; persistent indexing, backfill, scheduled ingestion, archive-wide duplicate detection, monitoring/recovery and final access-mode sign-off.
## Status rules

- **Done:** acceptance criteria are met and evidence is recorded.
- **In Progress:** implementation work has started.
- **Needs Verification:** code exists, but the required functional/device/test evidence has not been recorded.
- **Blocked:** work cannot proceed because a dependency or external condition is blocking it.
- **Decision Needed:** a product or architecture decision must be made before implementation.
- **Not Started:** work has not begun.

Do not mark a task Done just because code has been committed or a Vercel deployment is READY. Record the test or evidence that proves its acceptance criteria.

## Task register

| ID     | Phase   | Deliverable                                                                        | Priority | Status             | Dependencies                                   |
| ------ | ------- | ---------------------------------------------------------------------------------- | -------- | ------------------ | ---------------------------------------------- |
| GD-001 | Phase 0 | SvelteKit 3 + Vercel project foundation                                            | P0       | Done               | —                                              |
| GD-002 | Phase 0 | Initial Gazette search workspace and result cards                                  | P0       | Done               | GD-001                                         |
| GD-003 | Phase 0 | Complete portal department/classification catalogue                                | P0       | Done               | GD-001                                         |
| GD-004 | Phase 0 | Baseline Gazette listing API endpoint and PDF links                                | P0       | Done               | GD-001                                         |
| GD-005 | Phase 0 | Connect repository to Vercel and publish production build                          | P0       | Done               | GD-001                                         |
| GD-006 | Phase 0 | Verify responsive layout, focus states and touch targets                           | P1       | Needs Verification | GD-002                                         |
| GD-007 | Phase 0 | Verify URL-restored filters, pagination and Back/Forward                           | P1       | Needs Verification | GD-002                                         |
| GD-101 | Phase 1 | Capture sanitized HTML fixtures for default, filtered, paginated and empty results | P0       | Done               | GD-004                                         |
| GD-102 | Phase 1 | Refactor HTML parsing into a testable pure parser module                           | P0       | Done               | GD-101                                         |
| GD-103 | Phase 1 | Match portal row layout, date input and Gazette-number header handling             | P0       | Done               | GD-004                                         |
| GD-104 | Phase 1 | Make page count and page navigation robust                                         | P0       | Done               | GD-101; GD-102                                 |
| GD-105 | Phase 1 | Validate query parameters and normalize date formats safely                        | P0       | Done               | GD-103                                         |
| GD-106 | Phase 1 | Add parser unit tests and PDF URL allowlisting tests                               | P0       | Done               | GD-101; GD-102                                 |
| GD-107 | Phase 1 | Add API integration tests for filters, errors, timeout and empty results           | P0       | Done               | GD-105; GD-106                                 |
| GD-108 | Phase 1 | Run documented live smoke tests across representative queries                      | P0       | Done               | GD-107                                          |
| GD-109 | Phase 1 | Add lockfile and deterministic CI with check, lint, tests and build                | P0       | Done               | GD-106; GD-107                                  |
| GD-110 | Phase 1 | Add bounded retry, cache policy and graceful upstream failure handling             | P1       | Done               | GD-107; GD-108                                 |
| GD-201 | Phase 2 | Verify PDF responses, content type, size and range support                         | P0       | Done               | GD-108                                         |
| GD-202 | Phase 2 | Build embedded PDF viewer with download/open-original fallbacks                    | P1       | Needs Verification | GD-201                                         |
| GD-203 | Phase 2 | Extract searchable PDF text while retaining page boundaries                        | P0       | Needs Verification | GD-201                                         |
| GD-204 | Phase 2 | Detect scanned PDFs and benchmark OCR approaches                                   | P1       | In Progress        | GD-203                                         |
| GD-205 | Phase 2 | Implement bounded OCR fallback for scanned Gazettes                                | P1       | Needs Verification | GD-204                                         |
| GD-206 | Phase 2 | Compare extracted PDF content with listing metadata                                | P0       | In Progress        | GD-203                                         |
| GD-301 | Phase 3 | Choose a Vercel Marketplace PostgreSQL provider after cost/limits review           | P1       | Done    | GD-108; GD-203                                 |
| GD-302 | Phase 3 | Design Drizzle schema for Gazettes, files, pages, versions and runs                | P1       | Done               | GD-301; GD-203                                 |
| GD-303 | Phase 3 | Build idempotent backfill and incremental ingestion                                | P1       | In Progress        | GD-302; GD-206                                 |
| GD-304 | Phase 3 | Schedule incremental sync using Vercel Cron                                        | P1       | In Progress        | GD-303                                         |
| GD-305 | Phase 3 | Add canonical URL and content-hash duplicate detection                             | P1       | Needs Verification | GD-302; GD-303                                 |
| GD-306 | Phase 3 | Evaluate Vercel Blob for cached PDFs and extraction artifacts                      | P2       | Done               | GD-301; GD-203                                 |
| GD-307 | Phase 3 | Implement full-text search with ranked snippets and facets                         | P1       | In Progress        | GD-302; GD-303                                 |
| GD-401 | Phase 4 | Create stable Gazette detail page with metadata and viewer                         | P1       | In Progress        | GD-202; GD-302                                 |
| GD-402 | Phase 4 | Add result sorting, counts and matched-text highlighting                           | P1       | In Progress        | GD-307                                         |
| GD-403 | Phase 4 | Build citation copy/export with page references                                    | P1       | In Progress        | GD-401; GD-203                                 |
| GD-404 | Phase 4 | Add recent searches and local bookmarks                                            | P2       | Needs Verification | GD-401; GD-402                                 |
| GD-405 | Phase 4 | Link amendments, corrigenda and related Gazettes                                   | P1       | In Progress        | GD-206; GD-307                                 |
| GD-406 | Phase 4 | Evaluate private notes and saved research collections                              | P2       | Decision Needed    | GD-301; GD-404                                 |
| GD-501 | Phase 5 | Add source provenance and discrepancy warning states                               | P0       | In Progress        | GD-206; GD-302                                 |
| GD-502 | Phase 5 | Review SSRF, allowlists, XSS, input bounds, rate limits and headers                | P0       | In Progress        | GD-107; GD-201; GD-303                         |
| GD-503 | Phase 5 | Complete WCAG 2.2 AA audit and remediate critical issues                           | P1       | In Progress        | GD-006; GD-401; GD-402                         |
| GD-504 | Phase 5 | Test Core Web Vitals, large PDFs, mobile networks and memory                       | P1       | Not Started        | GD-202; GD-307; GD-401                         |
| GD-505 | Phase 5 | Add production error and scheduled-ingestion monitoring                            | P1       | In Progress        | GD-304                                         |
| GD-506 | Phase 5 | Document backup, retention, deletion and recovery policy                           | P1       | In Progress        | GD-301; GD-302; GD-303                         |
| GD-601 | Phase 6 | Decide public/private access, domain and Vercel protection settings                | P1       | Decision Needed    | GD-502; GD-503                                 |
| GD-602 | Phase 6 | Run end-to-end acceptance against a fixed Gazette test set                         | P0       | Not Started        | GD-108; GD-206; GD-401; GD-403; GD-503; GD-504 |
| GD-603 | Phase 6 | Write deployment, rollback, ingestion and troubleshooting runbook                  | P1       | In Progress        | GD-304; GD-505; GD-506                         |
| GD-604 | Phase 6 | Complete controlled pilot and production sign-off                                  | P0       | Not Started        | GD-601; GD-602; GD-603                         |



## Operational readiness update — 3 December 2026

- **PR #72 merged** as `4904d578`; PR CI and the subsequent `main` push CI both passed `npm ci`, `npm run check`, `npm run lint`, `npm test` and `npm run build`.
- **GD-506 / GD-603:** added an explicit backup/restore and monitoring checklist to the operations runbook. It distinguishes verified Neon connectivity/schema state from unverified backup coverage, external backup storage, restore rehearsal, retention/RPO/RTO, alert ownership and spend controls. No production backup or restore was run.
- **Ingestion gate:** the owner-approved one-page test is still pending a trusted authenticated execution path. No secret was read or exposed and no archive rows have been written. Do not start a full backfill.
- **Next:** confirm the actual Neon plan's backup/restore guarantees and retention; obtain approval for an encrypted independent backup destination and RPO/RTO; rehearse restore in an isolated branch; assign monitoring ownership; then perform the already-approved bounded ingestion test through a trusted environment and verify its ledger and deduplication.

## Current next-up sequence

1. **GD-503** — continue WCAG 2.2 AA work; the PDF reader now has modal focus containment/restoration and safer keyboard shortcuts, but browser and assistive-technology verification remains open.
2. **GD-202 / GD-203 / GD-404** — run real-browser PDF reader, text search, page-specific citation and bookmark QA.
3. **GD-204 / GD-205** — verify bounded multi-page OCR on representative scanned Gazettes, including CDN failures, cancellation, confidence and device memory.
4. **GD-502 / GD-504** — complete CSP design, independent security and device/performance reviews.
5. **GD-301 / GD-306** — select and provision Vercel Marketplace database/storage only after account authorization and cost/recovery review.
6. **GD-303 / GD-304 / GD-305 / GD-307** — implement persistent ingestion, scheduling, archive deduplication and indexed search after the provider is approved.

## Decisions to resolve when their phase is reached

- **GD-301:** Vercel Marketplace PostgreSQL provider, including cost, plan limits, region and backup/restore.
- **GD-306:** whether Vercel Blob adds enough value to justify storing cached PDFs/artifacts rather than linking to the official source.
- **GD-406:** whether private notes/collections require user accounts and what access model is needed.
- **GD-601:** public or restricted launch, custom domain and Vercel deployment-protection settings. Do not change the current protection configuration without an explicit decision.

## Update procedure

1. Update status, owner and progress in the workbook when work starts.
2. Add the branch, PR, test report or deployment URL in the evidence column.
3. Update this Markdown status register when a task changes state.
4. Mark Done only after the acceptance criteria in the workbook/roadmap are met.
5. Review P0 tasks, blocked items, decisions and phase exit gates at each implementation checkpoint.

See [ROADMAP.md](ROADMAP.md) for phase outcomes, sequencing and release gates. See the [project README](README.md) for platform and source-of-truth notes.


## Live recovery and monitoring assessment — 3 December 2026

- Neon account API confirms the linked organization is on `free_v3`; production history retention is **6 hours**, with **no automatic snapshot schedule** and **no manual snapshots** currently listed. No independent backup or restore rehearsal is configured. No plan or backup settings were changed.
- Vercel live checks: `/api/health` HTTP 200, `/api/ready` HTTP 200, unauthenticated cron HTTP 401. Runtime error aggregation for 24 hours reported no errors; a 30-minute runtime-log query returned no logs. Hobby runtime-log retention is one hour, so longer log history is unavailable.
- Keep recovery objectives, snapshot schedule, independent backup destination, alert delivery and owner approval as release gates. Durable ingestion ledger records must be the source of truth after ingestion is activated.
- The approved one-page ingestion test remains pending a trusted authenticated execution path; no secret was accessed and no archive rows were written.


## Mobile reader and archive accessibility checkpoint — 3 December 2026

- **Commit `a0fe159`:** mobile PDF viewer now uses the dynamic viewport height and gives both the page canvas and text-search pane usable minimum vertical space on narrow screens. Changing the page number now routes through the bounded page-navigation helper so out-of-range entries are clamped consistently.
- **Commit `5573279`:** archive pagination links now have explicit accessible names, visible keyboard focus, and are removed from keyboard navigation when disabled. The current page is announced, active filters are exposed as a named group, and the archive search field has a visible focus ring.
- **Validation:** source-level changes only; no deployment was triggered. CI and real mobile/keyboard/screen-reader behavior have not yet been verified.

## UI refinement checkpoint — 3 December 2026

- **Commit `11e2380`:** archive result summary now reports the visible record range (for example, “Showing 21–40 of 86”) instead of only the overall count, making pagination context clearer.
- **Commit `b0d8886`:** multi-page OCR now displays a visible progress track, percentage, live stage announcement and a short explanation that recognized pages become searchable as they finish. Reduced-motion preferences disable the progress animation transition.
- **Validation:** source changes committed to `feat/gazette-search-improvements`. No deployment was triggered. Automated checks and real-device/assistive-technology behavior remain unverified pending the available CI/preview path.

## First PDF archive and bounded text extraction — 3 December 2026

- **GD-701 — bounded PDF archiving:** PR #78 merged as `f2d715f6`, production deployment READY. The first authenticated archive invocation returned `status=processed`. Neon independently verified record `9916702c-060c-4195-ba42-f4ea542f0430` linked to document `a539a13a-dff6-4bda-9af9-c1f3cd6481f8`, SHA-256 `71d602608b1866ffd4b1eb6f53a7f9944241db69c2ac946cca49d3356058bd13`, 61,250 bytes and content type `application/pdf`.
- **GD-702 — text extraction (PR #79 merged as `a9aedbb0`):** added additive migration 0002, a per-document extraction queue and lease, ten-page request batches, a 200-page / one-million-character per-document cap, idempotent page upserts and the authenticated `/api/cron/extract-text` route. Extracted page text feeds the existing PostgreSQL full-text search; image-only documents are marked `needs_ocr`.
- **PR #79 CI:** GitHub Actions run [#47116226859](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47116226859) completed successfully. This validates the code pipeline, not the production migration or a live extraction run.
- **Safety boundary:** migration `0002_document_text_extractions.sql` has not been applied to production Neon. No extraction cron is configured and no bulk PDF archive or extraction has been started. After the migration is separately approved and applied, test only the already archived first PDF before expanding.
- **Acceptance:** page rows in Neon match actual extracted pages; image-only pages remain represented with empty `pdf_text` rows and document status `needs_ocr`; full-text search returns a result with the expected page reference; retrying a batch creates no duplicate page rows; concurrent requests cannot hold the same active lease.

## Text extraction queue contention hardening — 4 December 2026

- **Commit `03f31f3`:** extraction claim selection now retries the compare-and-set claim up to three times when another request wins the same candidate, then proceeds to the next queued document.
- **Commit `c29178b`:** when no claim is acquired, the endpoint checks for remaining queued or leased work and returns HTTP 202 with `status=pending` rather than incorrectly claiming the extraction queue is complete.
- **Commit `3aff838`:** added a source-level regression check for claim retries, stable candidate ordering and truthful pending/completed responses.
- **Commit `0756b99`:** removed a temporary CI debug step that ran `prettier --write` before `npm run lint`; formatting validation is now non-mutating and the existing lint command remains the formatting gate.
- **Commit `6e0960e`:** corrected the README's stale claim that no persistent Gazette index exists; it now distinguishes the provisioned limited archive from the historical backfill and extraction work that remain gated.
- **Validation boundary:** changes are on `feat/gazette-search-improvements`. The CI workflow does not trigger on feature-branch pushes; no pull request was opened because Vercel automatically deploys pull-request previews and the build-rate limit remains the deployment gate. The container could not reach GitHub to clone the branch, so local commands could not be run. No live Neon migration, extraction request, Vercel deployment or production data change has been performed for this follow-up.

## Final implementation checkpoint before QA — 3 December 2026

- **PDF zoom controls — commits `af1540a`, `6a29418`, `2d6a8f5`:** centralized zoom updates with bounded 60%–240% scaling, disabled controls at the limits, and a one-action reset to the reader's 115% default. Existing page rendering and scroll-to-inspect behavior are retained.
- **OCR recovery — commit `af1540a`:** a scanned page that produces no readable text is now treated as a failed page rather than silently counted as a successful document OCR run. Successfully recognized pages remain available; failed pages are excluded from the completed set and can be retried.
- **Theme and form accessibility — commit `11c7faa`:** improved muted text contrast tokens in light and dark themes and extended the global visible keyboard-focus treatment to textareas.
- **Validation boundary:** these are implementation changes only. No QA, CI run, preview deployment or production deployment was initiated in this checkpoint. Browser/device, keyboard/screen-reader, contrast measurement and PDF/OCR behavior still require the separately planned QA pass.


## UI phases 1–4 implementation checkpoint — 3 December 2026

**Status: implementation pass complete; QA intentionally deferred.**

- **Phase 1 — visual consistency:** refined homepage mobile hero typography and result-card hover/focus treatment; standardized archive/detail metadata presentation; improved detail-page title wrapping and primary/secondary action sizing. Existing shared design tokens remain the source for light/dark surfaces, borders, typography and accent colours.
- **Phase 2 — interaction refinement:** added global disabled-button cursor feedback, touch-friendly interaction defaults, consistent anchor scroll offsets and a site-wide reduced-motion fallback. PDF zoom percentage is now announced as an output; zoom controls retain their bounds and reset action.
- **Phase 3 — responsive refinement:** tightened the homepage title at narrow widths, allowed long Gazette titles to wrap safely, reduced PDF canvas-pane padding on small screens and added minimum-width safeguards to the reader's split panes. Existing archive filters and result cards continue to wrap on narrow viewports.
- **Phase 4 — final polish:** corrected primary-action foreground colours to use the theme-aware `--accent-contrast` token rather than hard-coded white, including archive search, detail recovery and PDF/OCR actions. This prevents pale accent backgrounds in dark mode from retaining low-contrast white labels.
- **Source commits:** `977ae03` (global interaction and motion defaults), `6448d84` (homepage), `2801e5c` (archive), `a938aff` and `7eb49c1` (Gazette detail), `c60a845` (PDF reader), `31db2e6` (archive theme contrast), `c4cfc29` (PDF/OCR theme contrast).
- **QA boundary:** no test suite, CI workflow, browser, assistive-technology or visual QA was run as part of this implementation pass. No preview/production deployment was triggered and GitHub Pages remains unused. Phase 5 QA remains open until the Vercel deployment limit resets.


## Keyboard-first archive search refinement — 4 December 2026

- **Commit `73541b4`:** added the `/` keyboard shortcut to focus the homepage Gazette search field from anywhere on the page, while leaving normal typing in inputs, textareas, selects and editable content untouched.
- Added a visible slash-key hint, an explicit accessible clear-query button and focus restoration to the search field after clearing. The search remains submit-based; this does not introduce extra API requests or change filter state.
- **Validation boundary:** source-level implementation only. Vercel preview deployments are disabled and non-main branch builds are configured to be skipped while deployment capacity is constrained. No browser, device, CI or visual verification has been run; keep Phase 5 QA open.


- **Commit `6cd4182`:** shortened the homepage search guidance to make the primary task and the Indexed archive distinction quicker to understand. The Refine search disclosure remains collapsed by default; advanced department, classification and date filters are shown only when the visitor opens it.


- **Commit `4b7638d`:** applied the same `/` focus shortcut to the Indexed Gazette archive search and added a visible shortcut hint beside its search guidance. Both search surfaces now use the same keyboard convention; typing inside an editable field is unaffected.

## Indexed archive result-card hierarchy — 4 December 2026

- **Commit `e1c6803`:** reorganized archive result metadata into a compact, labelled Gazette-number/listed-date row; improved title prominence and department/classification chip wrapping; clarified page-level full-text matches with an accessible “Text match · PDF page N” indicator; and labelled highlighted snippets as matched excerpts.
- The result continues to distinguish indexed text from the authoritative source PDF. No search query, ranking, record fields, route destinations or database behavior were changed.
- **Validation boundary:** source-level implementation only. No CI run, browser/device/assistive-technology test or Vercel deployment was performed. Keep visual and interaction QA open until the preview capacity is available.
- **Commit `49c54d5`:** made the page-match indicator a direct link to the original Gazette PDF with the matched page fragment (`#page=N`). The link has an explicit accessible name and opens separately, while the Gazette detail action remains available.

## Gazette detail and PDF reader refinement — 4 December 2026

- **Commit `ad825c3`:** improved page-linked extraction cards with clearer page/method metadata, responsive source/citation actions and more readable text sizing. Extracted pages longer than the initial 2,400-character preview now expose the remaining extracted text in an accessible disclosure instead of hiding it permanently.
- **Citation consistency — commits `8edc2dc`, `6370ee9`, `f177be2`, `711b510`:** both the detail page and PDF viewer use the shared citation builder. Citations now include the Gazette title when available while preserving the existing number/date/department/page/source fields. Added a regression test for title inclusion; older citations without a title retain their existing format.
- **PDF reader controls — commit `fb2d592`:** page navigation now rounds finite input to an integer and clamps it to the valid page range; the numeric page field has an explicit accessible name, integer step and disabled state before the document loads. Current page changes are announced, the PDF canvas label includes the total page count, copied-citation feedback has a live status, and text-search clear/result controls have explicit accessible names. Zoom-in now has the same disabled-state styling as zoom-out at its limit.
- **Regression coverage — commit `20cf461` (PDF reader controls) and `711b510` (citation title):** updated source-level tests for accessible page controls, search-result navigation and title-bearing citations.
- **Validation:** GitHub Actions CI run [#499](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47263756036) passed on commit `c7fb02c`: `npm ci`, `npm run check` (0 Svelte errors/warnings), `npm run lint` (all matched files pass Prettier), `npm test` (206 passed, 0 failed, 5 skipped) and `npm run build`. The one-time formatter workflow was removed after normalizing the branch; the standard CI workflow remains non-mutating and now runs on feature-branch pushes. Browser rendering, keyboard/screen-reader and physical-device QA remain pending until Vercel preview capacity is available. No Vercel deployment or production data change was made.

## Mobile PDF viewport refinement — 4 December 2026

- **Commit `2aa2240`:** changed the two-row mobile PDF workspace to use zero-minimum fractional tracks. This lets the preview and extracted-text pane divide the actual remaining dialog height on short screens instead of imposing a combined 480px minimum that could force content beyond the available viewport.
- The PDF canvas now uses a fluid-width container and a responsive maximum width. Its CSS height follows its aspect ratio while the backing canvas retains the render resolution, allowing narrow screens to see the page without mandatory horizontal scrolling at the default zoom. User zoom controls remain available.
- **Commit `eec0ede`:** added a responsive-layout regression test for the shrinkable mobile rows and constrained canvas.
- **Validation boundary:** implementation and source-level regression coverage committed on the feature branch. Run full CI; actual device/browser testing remains pending until preview capacity is available.


## Gazette detail navigation and relationship provenance — 4 December 2026

- **Commit `946bf6d`:** replaced the standalone archive back-link with an accessible breadcrumb, including a labelled navigation landmark and current-page indication.
- **Commit `a7eedac`:** added regression coverage for the breadcrumb and related-record evidence presentation.
- Related Gazette records now explicitly explain that displayed links come from recorded relationship evidence, not inferred title similarity or search terms. Each relationship has a clear heading and a visible verified/unverified status; missing indexed records remain non-clickable and are described as unavailable in the current index.
- The original Gazette PDF remains identified as the authoritative source. No adjacent/previous/next record links have been fabricated because the current detail query does not provide a verified chronological ordering context.
- **Validation:** GitHub Actions run [#47273478119](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47273478119) passed on commit `fae79cc0`: Svelte diagnostics reported 0 errors / 0 warnings, Prettier passed, 212 tests completed (207 passed, 0 failed, 5 skipped), and the production build passed. Manual responsive, keyboard and screen-reader verification remains pending until browser preview capacity is available.

- **Test hardening:** the relationship-status regression assertions verify both visible status labels independently of Prettier's multiline formatting. The final full CI run is recorded above.


## Gazette source-document grouping and page citation provenance — 4 December 2026

- **Repository and detail page — commits `89b4933` and `865b346`:** the detail loader now returns linked source-document metadata separately and groups each extracted page beneath its actual source PDF. The primary Gazette PDF is presented first; linked amendments, corrigenda, attachments and related PDFs remain separately identified using the recorded relationship type.
- Source PDFs with no extracted pages remain visible with an explicit no-text-yet message. This avoids implying that an empty extraction means the source document is absent.
- **Page-level provenance:** every extracted page opens its own source PDF at the matching `#page=N` fragment. Page citations now use that page's source PDF URL rather than always citing the Gazette's primary PDF. Page heading IDs include the source document ID so repeated page numbers across separate PDFs remain unique.
- **Regression coverage — commits `331019c`, `d1d8ab7`, `9d44696`, `77d7358`, `3f6ad6f`:** covers source grouping, document-specific page IDs, page-fragment links and source-specific citations.
- **Validation:** GitHub Actions run [#47274587630](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47274587630) passed: Svelte diagnostics, Prettier, automated tests and production build all succeeded. Final test totals are recorded in the run logs. Browser/device and assistive-technology QA remain pending; no Vercel deployment or production database change was made.


## Gazette unavailable-state fallback hardening — 4 December 2026

- **Commits `e508133` and `7464854`:** the Gazette detail server fallback now returns `documents: []` alongside empty page and relationship collections when the archive database is unavailable. This keeps the newly grouped source-PDF section renderable in the unavailable state instead of attempting to read an undefined collection.
- Added a regression test covering the fallback shape and its unavailable-state flag.
- **Validation:** GitHub Actions run [#47287303258](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47287303258) passed on commit `7025d45`: Svelte diagnostics 0 errors / 0 warnings, Prettier passed, 215 tests (210 passed, 0 failed, 5 skipped), and production build passed.
- No production database change, Vercel deployment or GitHub Pages deployment was made. Browser/device and assistive-technology QA remain pending.

## Archive matched-page source provenance — 4 December 2026

- **Commits `924bd4e`–`786d4a2`:** full-text archive search now returns the canonical PDF URL and recorded relationship type for the same page that produced the selected match. The result action opens that exact PDF at the matching `#page=N` fragment; the separate **Original PDF** action continues to point to the primary Gazette source.
- The matched page, source URL, relationship type and excerpt use the same deterministic ordering (match rank, page number, document ID and extraction method), preventing a snippet from one linked PDF being paired with another document's page link.
- Added regression coverage for the returned provenance fields, deterministic tie-breaking and archive link behavior.
- **Validation:** GitHub Actions run [#47296628638](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47296628638) passed: Svelte diagnostics reported 0 errors / 0 warnings; Prettier passed; 217 tests completed (212 passed, 0 failed, 5 skipped); production build passed.
- No Vercel or GitHub Pages deployment, production migration or production data change was made. Manual browser, responsive-device and assistive-technology QA remains pending until Vercel preview capacity is available.

## Linked source-document deduplication — 4 December 2026

- **Commits `df85b99` and `f6dc60d`:** archive detail data now collapses repeated links to the same source PDF into one document entry. If the same document has multiple recorded relationship labels, `primary_pdf` takes precedence; otherwise the relationship is selected deterministically by type, URL and document ID. Evidence notes remain attached to the selected relationship row.
- Archive full-text result selection now also includes `relationship_type` in the shared tie-break order for the matched page, source URL, relationship label and excerpt. This removes ambiguity where the same document-page row is joined through multiple relationship types.
- Added unit tests for duplicate-PDF collapse, primary relationship precedence and stable secondary selection independent of input order, plus regression coverage for all four search-selection order clauses.
- **Validation:** GitHub Actions run [#47356026467](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47356026467) passed: Svelte diagnostics 0 errors / 0 warnings; Prettier passed; 219 tests (214 passed, 0 failed, 5 skipped); production build passed.
- No production migration, ingestion, Vercel deployment or GitHub Pages deployment was performed. Browser/device and assistive-technology QA remain pending.

## PDF viewer keyboard focus fallback — 4 December 2026

- **Commits `3bd77cc` and `f0e0898`:** the PDF viewer focus trap now accepts a fallback target. If a dialog temporarily has no tabbable controls, Tab and Shift+Tab keep focus on the dialog container instead of allowing focus to escape the modal. Normal first/last-control wrapping and in-dialog tab movement remain unchanged.
- **Regression coverage:** `tests/viewer-keyboard.test.js` verifies both Tab directions use the dialog fallback when the focusable list is empty, while preserving the existing wrap and normal-navigation cases.
- **Validation:** GitHub Actions run [#47358091746](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47358091746) passed on commit `487d665`: Svelte diagnostics 0 errors / 0 warnings, Prettier passed, 219 tests (214 passed, 0 failed, 5 skipped), and production build passed.
- **QA boundary:** this completes automated regression validation only. Manual keyboard, screen-reader, browser and physical-device checks still require a live preview; no Vercel deployment, GitHub Pages deployment, production migration or ingestion was triggered.

## Multi-document Gazette detail completeness — 4 December 2026

- **Commit `3965ac7`:** removed the global 200-row cap from the Gazette detail page extraction query. The old cap could truncate extracted pages across all linked PDFs combined, even though extraction is bounded per PDF. The query now applies the 200-distinct-page bound independently to each linked source document and orders rows by document, page and extraction method before the existing longest-text deduplication.
- Gazette relationship rows are now ordered deterministically by relationship type and record IDs, avoiding database-dependent ordering in the detail view.
- Added regression coverage for the per-document page bound and deterministic relationship ordering.
- **Validation:** GitHub Actions run [#47358564154](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47358564154) passed on commit `598ce42`: Svelte diagnostics 0 errors / 0 warnings; Prettier passed; 221 tests (216 passed, 0 failed, 5 skipped); production build passed.
- No production migration, ingestion, Vercel deployment or GitHub Pages deployment was performed. Live Neon query behavior and visual/accessibility QA remain pending.

## Archive sort stability and PostgreSQL null ordering — 4 December 2026

- **Commit `138869f`:** archive search sort modes now use explicit PostgreSQL `NULLS LAST` expressions for listed dates. This preserves the intended order for undated Gazette records while remaining compatible with the repository's installed Drizzle ORM version.
- **Regression coverage:** the archive provenance/search test verifies all five sort modes include stable record-ID tie-breakers and explicit nulls-last date ordering.
- **Validation:** GitHub Actions run [#47391192911](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47391192911) passed on commit `e27b599`: Svelte diagnostics 0 errors / 0 warnings; Prettier passed; 222 tests (217 passed, 0 failed, 5 skipped); production build passed.
- Earlier intermediate commits in this change sequence failed type-check or formatting; the latest run above is the corrected, green result.
- No Vercel/GitHub Pages deployment or production data operation was performed. Visual and assistive-technology QA remains gated on an available preview.


## Search branch reconciliation — 4 December 2026

- Opened draft PR #87 to consolidate the existing Gazette search improvements without merging into production.
- Latest branch commit `e651699` passed GitHub Actions run [#47391372696](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47391372696): 222 tests (217 passed, 5 skipped), Svelte diagnostics, formatting and production build passed.
- Reconciled the latest `main` changes from PRs #85 and #86 into this branch. The shared `ThemeToggle` is retained across the live search, archive and Gazette detail pages; PDF page-number accessibility guidance and Enter-key commit behavior are retained alongside the branch's responsive PDF toolbar.
- This merge is branch-only. No production deployment, database migration or Gazette ingestion was initiated. Visual browser/device QA remains pending.

## Reconciled branch validation and preview — 4 December 2026

- **Reconciled head:** `6f2f60f` includes the current `main` history (PRs #85 and #86), retains the Gazette search implementation, and is 153 commits ahead / 0 behind `main`.
- **Validation:** GitHub Actions run [#47396913846](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47396913846) passed: Svelte diagnostics 0 errors / 0 warnings, Prettier passed, 222 tests (217 passed, 0 failed, 5 skipped), and production build passed. Pull-request run [#47396921890](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47396921890) also passed.
- **Preview:** a Vercel preview was requested for this branch and commit, but Vercel returned `BUILD_FAILED` / `Resource provisioning failed`. No working preview URL is available, so browser/device and assistive-technology QA remain pending.
- No production deployment, production database migration or Gazette ingestion was initiated. Keep PR #87 in draft until preview QA is completed.


## Production UI QA and remediation — 5 December 2026

- **PR #87:** merged to `main` at `a06a419`; production deployment `dpl_HHTERrSKBVkrxPBNjDKitKSbvu6h` is READY. Post-merge CI run [#597](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47397780388) passed.
- **Production QA coverage:** homepage and live-portal search, saved/recent controls, theme cycling, archive filters/sorting/pagination, representative Gazette detail pages, direct source PDFs, and desktop/mobile layouts were exercised.
- **Verified UI defects:** first PDF canvas render ran before Svelte mounted the canvas; OCR loaded a default-only Tesseract.js ESM bundle as if it had a named `createWorker` export; the mobile theme button could stretch; keyword archive search failed while page-text indexing was empty.
- **PR #88 remediation:** waits for the canvas mount with `tick()`; normalizes Tesseract.js named/default export shapes; constrains the shared theme control; and uses an explicitly labelled metadata-only archive search until extracted PDF pages exist. Safe server-side logging was added for archive-search failures.
- **Regression tests:** added checks for canvas lifecycle, OCR export resolution, metadata-only search messaging, and compact mobile theme sizing.
- **Latest CI:** PR #88 run [#611](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47523625331) passed Svelte diagnostics, Prettier, tests and production build.
- **Neon read-only audit:** 40 Gazette metadata records, 1 source document, 1 record-document link and 0 extracted page rows. Latest ingestion run `dcccbcfd-a297-4a90-95e1-b05fbc7c752b` remains `queued` at cursor page 5 with 40 inserted records and no finish timestamp. Do not treat this as completed PDF extraction or full-text indexing.
- **Data-quality exception:** Gazette 384 is listed as 27 Nov 2026 while the linked PDF heading reads 10 Aug 2026. The UI warning is retained; source metadata must not be silently changed without verifying the official record.
- **Preview blocker:** Vercel preview deployment `dpl_5yfLkg5Sp1qtnZrCBQ9TcJsdbWL1` failed with `Resource provisioning failed`. No preview is available for final browser verification.
- No production database writes, migration, ingestion, or production deployment were performed during this QA remediation. PR #88 remains draft until preview QA is possible and the production-deployment gate is explicitly approved.

- **Latest branch head:** `06edb04`. GitHub Actions run [#615](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47523892822) passed after the metadata-only sort label and formatting adjustment.


## PR #88 final preview retry — 5 December 2026

- **Current PR head:** `83908f8ec4aa2117e02d0382ea9bf63a030104d2` (`fix/production-ui-qa-issues`); PR #88 remains open, draft and mergeable.
- **Latest CI:** GitHub Actions run [#616](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47523966904) passed all steps: `npm ci`, Svelte diagnostics, Prettier, automated tests and production build. The test suite reports 222 passed, 0 failed and 5 skipped.
- **Preview retry:** forced a new Vercel preview for the exact current PR head. Deployment `dpl_9xkVDrv1N5DNkWarTAURRF1ZxuXi` failed with `BUILD_FAILED` / `Resource provisioning failed`, matching the earlier preview failure. No preview URL is usable; deployment event logs returned no further diagnostic events. Stop blind retries and resolve the Vercel project/team provisioning issue before attempting another preview.
- **Production state:** production deployment `dpl_HHTERrSKBVkrxPBNjDKitKSbvu6h` remains READY on `main` commit `a06a4194b14438142d5e232e4ed840f9e3891dbc`. PR #88 has not been merged or deployed.
- **QA boundary:** code and CI validation are complete for this branch, but visual/browser verification of the PDF canvas, OCR, mobile theme control and metadata-only archive search remains pending because no preview is available.
- No Neon writes, migration, ingestion, production deployment or production configuration changes were performed. Keep PR #88 in draft; do not merge until preview QA is completed and the production-deployment gate is explicitly approved.


## Vercel preview provisioning investigation — 5 December 2026

- **Team plan and project link:** the project is linked to the expected GitHub repository under the `leenusdarnal's projects` Vercel team, which is on the Hobby plan. No duplicate project or repository-link mismatch was found.
- **Latest failed deployment:** `dpl_9xkVDrv1N5DNkWarTAURRF1ZxuXi`, source commit `83908f8ec4aa2117e02d0382ea9bf63a030104d2`, state `ERROR`, error code `BUILD_FAILED`, message `Resource provisioning failed`. Vercel deployment events returned no build-event diagnostics.
- **Production control:** the existing production deployment remains READY on `main` commit `a06a4194b14438142d5e232e4ed840f9e3891dbc`; custom production alias remains attached. Preview SSO protection is enabled for non-custom domains; this affects access protection, not the reported provisioning failure.
- **Diagnosis:** the deployment is associated with the correct project and branch. The available Vercel API response does not expose a root cause beyond infrastructure resource provisioning. This cannot responsibly be fixed by changing application code or repeatedly submitting deployments.
- **Next action:** inspect the failed deployment's detail/build diagnostics in the Vercel dashboard or raise the deployment ID with Vercel support. Once provisioning is healthy, create one preview and complete browser QA. Do not change the project plan, build settings, SSO protection, environment variables or production configuration without owner approval.
- No production deployment, Neon write, migration or ingestion was performed.


## Preview-deployment budget policy and latest CI — 5 December 2026

- **Owner decision:** Vercel Preview Deployments have been disabled to preserve the Hobby/free deployment allowance. Do not create or retry preview deployments unless the owner explicitly requests it.
- **QA workflow:** use GitHub Actions for type/Svelte checks, formatting, automated tests and production builds. Use local builds for visual checks where a local environment is available. Production browser QA is not a substitute for preview QA and must not be used to validate unmerged code.
- **Latest PR #88 validation:** GitHub Actions run [#47525733199](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47525733199) completed successfully on head `bec5786`. All steps passed: dependency installation, `npm run check`, `npm run lint`, `npm test` and `npm run build`.
- **Release gate:** PR #88 remains draft and unmerged. Do not merge changes that trigger a production deployment without the owner's explicit approval.
- **Data gate:** keep Neon ingestion disabled; do not perform production writes, migrations or ingestion as part of this work without explicit authorization and the required ingestion safeguards.
- **Current boundary:** code-level CI is green, but real-browser verification of the PDF canvas/OCR/mobile layout and archive behavior remains outstanding. This is a known QA limitation, not a passing visual-QA claim.


## Production extraction rollout — 5 December 2026

- Owner authorized full completion of the production rollout.
- Applied additive migration `0002_document_text_extractions.sql` on production Neon branch `br-still-firefly-bcnlwgae`. The migration created the extraction queue table/index and seeded the existing archived source PDF as `pending`; verified the canonical PDF URL and SHA-256 identity remained unchanged.
- PR #88 UI remediation merged as `b5bd597b660c9a70c3d0ddcb09167b2db57ef47e`.
- PR #89 extraction lease atomicity is being rebased onto the updated main branch after PR #88's tracker/roadmap edits; retain its lease-lock, valid-progress gate and page/cursor integrity checks.
- Production extraction will be started only after the atomicity implementation is deployed, with PDF identity verification and bounded page batches.
- Vercel preview deployments remain disabled. Production deployment is authorized by the owner.


## Scheduled extraction worker — 5 December 2026

- Added a daily Vercel Cron for `/api/cron/extract-text` at 03:00 UTC, following the existing 02:00 UTC Gazette listing ingestion schedule.
- Each extraction invocation is bounded to at most ten PDF pages and one document; repeated daily runs resume from the stored page cursor. The endpoint uses the production `CRON_SECRET` for authentication.
- Production `CRON_SECRET` was previously empty. Replaced it with a cryptographically generated 256-bit secret scoped to the production environment. The secret is not stored in the repository or disclosed in the tracker.
- Preview deployments remain disabled; this change is intended for the next production deployment only.


## Metadata-only Gazette indexing — 9 December 2026

- **Owner decision:** index Gazette metadata only; open PDFs directly from the official Sikkim Government portal; retain official PDF URL, SHA-256 and byte size; remove extraction tables and related server-side code; index all available historical Gazette listing pages.
- **PR #91:** opened draft PR for metadata-only search, removal of the PDF extraction cron/worker/repository, removal of page-text schema models, archive UI copy and migration `0003_metadata_only_indexing.sql`.
- **Preserved:** Gazette records, source-document fingerprint rows, Gazette/document links, ingestion run history and evidenced Gazette relationships. The fingerprint job may temporarily fetch a PDF to calculate its SHA-256 and byte size, then discards the bytes. No PDF binary is stored.
- **Removed from runtime:** server-side PDF text extraction, extraction queue repository and extraction route. The 03:00 UTC slot now fingerprints one source PDF per day through /api/cron/archive-documents; it stores only URL, SHA-256, byte size and response metadata, then discards the downloaded bytes. Local PDF viewer rendering/OCR remains browser-only and is not saved to Neon.
- **Production read-only audit (9 December 2026):** 80 Gazette records, 1 source document, 1 record/document link, 0 extracted page rows and 1 legacy pending extraction job. Latest ingestion run remains queued at cursor page 9 with 80 records seen and 80 inserted.
- **Pending release gate:** run CI and code review on PR #91, apply migration 0003 to production only after successful validation, verify the extraction tables are gone while all metadata/fingerprints/links remain, then continue the all-history Gazette metadata backfill. Vercel preview deployments remain disabled.

- **Scheduled fingerprinting:** Vercel cron /api/cron/archive-documents is scheduled at 03:00 UTC daily, after metadata ingestion at 02:00 UTC. It processes one missing source-document fingerprint per run to keep each PDF download bounded. The Hobby cron allowance remains at two jobs: metadata ingestion and source fingerprinting.


## Phase 9 — historical archive completion (9 December 2026)

- **Source audit:** the official Gazette listing HTML reports 12,010 records. Direct checks found full ten-row pages at 500 and 1,000, a terminal short page at 1,201, and no records at 1,202. The portal's reported total differs by one from the terminal-page row count; treat the portal count as a reconciliation target, not a verified persisted-row count.
- **Pagination:** preserve the public search limit of 500 pages, but allow the trusted ingestion worker through page 2,000.
- **Historic URL compatibility:** official Gazette filenames containing spaces, commas and parentheses are accepted; non-official hosts, traversal, encoded path separators, control characters and non-PDF paths remain rejected.
- **Batch ingestion:** one scheduled invocation now checkpoints up to 25 pages under a single lease, using a 50-second execution budget and 10-second per-request timeout. Persistence failures keep the current page as the retry cursor.
- **Fingerprint throughput:** one scheduled invocation may process up to 100 PDFs, using the existing 50-second overall budget and a 10-second per-request timeout.
- **Data status at implementation start:** 80 records; one fingerprint; one primary-PDF relationship; 79 records missing primary-PDF links. No production cron was manually invoked and no production records were changed during this implementation.
- **Acceptance still pending:** scheduled backfill completion, reconciliation of the portal's reported count, complete PDF-link coverage, fingerprint coverage, and independent live QA after the scheduled batches have run.
