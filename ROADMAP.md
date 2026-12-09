# Gazette Desk — Implementation Roadmap

**Baseline:** 9 December 2026  
**Repository:** https://github.com/leenusdarnal/sikkim-gazette-research-desk  
**Production:** https://gazette-desk.vercel.app  
**Platform decision:** SvelteKit 3 + Vercel. Cloudflare is not part of this project.

This roadmap is sequence-driven, not date-driven. No delivery dates are promised until task owners and capacity are agreed. The accompanying workbook contains the editable 46-row task tracker, status dashboard, dependencies, acceptance criteria and rough engineering-day estimates.

## Product objective

Build a dependable research interface for Sikkim Government Gazette records. Users should be able to discover a Gazette, inspect the original PDF, search its contents, verify where each extracted fact came from and create accurate citations.

**Source-of-truth rule:** the official Gazette PDF remains authoritative. Portal listing metadata and automated extraction are discovery aids. If listing data and PDF content disagree, show the discrepancy and retain both source values; never silently rewrite the record or infer legal effect.

## Current implementation snapshot — 9 December 2026

**Latest verified milestones:** the SvelteKit 3 + Svelte 5 + Tailwind CSS v4 application is deployed on Vercel. The persistent Neon archive is metadata-only by explicit product decision: Gazette metadata, official PDF URL, SHA-256, file size and provenance links are retained; PDF binaries and extracted page text are not stored. The obsolete server-side extraction tables, code and workflow were removed. PR #93 merged the bounded three-PDF fingerprint batch at `54f940f62437d8d62627a706e7fbfa92642b83d3`. Post-merge GitHub Actions run #672 passed dependency installation, Svelte checks, Prettier, tests and production build. Vercel production deployment `dpl_4pgaYdABGwYs2sno5apkheSetGe4` is READY. Production homepage and `/archive` returned HTTP 200; `/api/health` and `/api/ready` returned HTTP 200; the unauthenticated fingerprint route returned HTTP 401. The latest read-only Neon audit found 80 Gazette records, one fingerprinted PDF, one primary-PDF link and 79 records awaiting fingerprints. The ingestion ledger showed cursor page 9, 80 records seen/inserted and zero failures. The full historical metadata backfill and fingerprint coverage remain incomplete. Backup/restore evidence, alert ownership, independent browser/device/accessibility/security checks and public/restricted access sign-off remain open.

The SvelteKit 3 + Tailwind CSS v4 + Vercel application and core research workflow are implemented. PRs #2–#20 and release, reliability, accessibility and archive-foundation PRs #22–#50 are merged into `main`. The current code includes:
- Search/filtering against the official Gazette portal with strict validation and a pure HTML parser.
- Same-origin PDF proxy with exact government-host/path allowlisting, bounded redirects, byte ranges, a 25 MB response cap, cancellation of rejected and followed-redirect response bodies, and validation of upstream HTTP 206 Content-Range/body-length consistency.
- PDF.js reader with page navigation, zoom, page-linked text extraction/search and original-source fallback.
- Automatic first-page metadata comparison for Gazette number, date and issuing department, including a guarded `S.G.P.G.` footer fallback when masthead text is absent.
- Opt-in first-page OCR for metadata comparison plus bounded multi-page OCR for searchable text. Multi-page OCR processes scanned pages only within the first 20 pages and caps each temporary canvas at 2.5 million pixels, including rounded canvas dimensions. OCR preserves successful pages across failures, retries only unfinished candidates, and isolates individual page failures. PDF text extraction is capped at 200 pages and one million characters; first-page metadata reads are capped at 100,000 characters. The PDF is not uploaded.
- Device-local bookmarks keyed by complete Gazette listing identity; verified wrong-department attachment quarantine, ten replayable recent searches, current-page reused-PDF URL warnings, source guidance and citations.
- Real portal fixtures for Excise pages 1/2/3/20, Home Department, State Acts/Ordinance, an exact date filter, no-record responses and malformed markup.
- Baseline browser security headers and a hash-based Content Security Policy on SvelteKit responses.

**Verified on 2 December 2026:** hosted GitHub Actions on Node 22.17.0 passed Svelte diagnostics (0 errors/0 warnings), Prettier, automated tests and the Vercel adapter production build for PRs #17 and #22–#34.

**Recent PDF/OCR hardening (PRs #56–#62, merged 2 December 2026):** shared and rounded-canvas OCR pixel limits; partial OCR progress preservation and per-page failure recovery; bounded PDF text joining and extraction (200 pages / 1 million characters); bounded first-page metadata text (100,000 characters). These PRs were merged at the user's direction while Vercel reported its daily deployment build-rate limit. The connected GitHub status did not expose separate Actions workflow runs for these PR heads, so do not treat them as CI-verified. Run the full CI pipeline and production smoke suite after the deployment limit resets. PR #23 strengthens the production smoke checks for HTTP 206/Content-Range consistency and security headers; PR #24 extracts and unit-tests the pure smoke assertions. The live production smoke matrix previously passed six checks: five listing cases covered 44 records and 44 allowlisted PDF URLs; a PDF range request returned HTTP 206 with `application/pdf`, `%PDF-` and a valid `Content-Range`.

**Data-integrity examples:** Gazette No. 347 is listed as Excise, dated 22 Aug 2025, but its linked PDF identifies Gazette No. 347 dated 16 Aug 2008 and Land Revenue and Disaster Management Department. Gazette No. 384 was listed as 27 Nov 2026 while its PDF heading/footer shows 10 Aug 2026. Both are flagged as potential source/attachment discrepancies; the app preserves both sources and does not infer legal effect.

**Accessibility updates:** PR #45 adds dynamic accessible names for saved/recent counts and a polite live region for result-count changes. PR #46 exposes the rendered PDF canvas as a labelled image. Both passed the complete GitHub Actions pipeline; manual browser and screen-reader verification remains outstanding.

**PDF proxy hardening:** PR #48 now cancels approved redirect response bodies before following their destinations; regression coverage confirms the redirect stream is released. CI passed the complete verification pipeline.

**PDF range hardening:** PR #50 validates upstream HTTP 206 responses against the requested byte range and returned body length, rejecting malformed or mismatched partial content. Regression coverage and the complete CI pipeline passed.

**Production deployment (3 December 2026):** PR #70 was merged as `def6d194`; the connected GitHub integration automatically produced a READY Vercel production deployment at `gazette-desk.vercel.app`. The deployed runtime returned HTTP 200 from `/api/health` and `/api/ready`, and HTTP 401 from `/api/cron/ingest` without credentials. Do not send or expose the secret. The ingestion route has not been called with authentication; no Gazette records have been ingested.

**Remaining evidence gaps:** live-browser and physical Android/iOS/Firefox/Safari verification of the PDF reader, bookmark flow, OCR worker/CDN path, OCR accuracy, accessibility, performance and memory; runtime verification of the configured hash-based CSP against inline theme initialization and OCR assets; independent application-security review (the connected Semgrep plan does not expose scanning); OCR beyond the first 20 pages; controlled first-page ingestion and persisted-record verification; broader backfill, archive-wide deduplication validation, monitoring/recovery and final public/restricted access sign-off.
## Delivery principles

1. **Correctness before scale:** parser fixtures and API tests precede bulk indexing.
2. **PDF evidence before AI features:** extract page-linked text and validate it before introducing summaries or semantic search.
3. **Provenance everywhere:** retain the official listing URL, PDF URL, retrieval time, document hash and page references for derived content.
4. **Vercel-first infrastructure:** SvelteKit, Vercel Functions, deployments, Cron and Blob where justified. A database may be selected through the Vercel Marketplace after cost and recovery checks.
5. **No premature accounts:** local bookmarks can come first. Shared private collections require an explicit access and account decision.
6. **Release gates are real gates:** security, accessibility, regression tests and recovery instructions are not optional post-launch polish.

## Phase overview

| Phase                  | Outcome                                                                                     | Priority                                | Exit gate                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 0. Foundation          | SvelteKit 3 app, initial search UI, portal filters, first API and Vercel deployment         | Baseline complete; verification remains | Production build is READY; portal filter catalogue is represented; initial source links work                              |
| 1. Reliable ingestion  | Repeatable HTML parsing, validation, pagination and deterministic automated tests           | P0                                      | Fixture and API tests pass; representative live smoke tests are recorded; CI is green                                     |
| 2. PDF intelligence    | Secure PDF retrieval, viewer, page-preserving text extraction and scanned-document handling | P0/P1                                   | Representative searchable and scanned PDFs are handled; extracted text retains page references; mismatches are reviewable |
| 3. Indexed archive     | Persistent Gazette corpus and incremental search index on Vercel-compatible services        | P1                                      | Backfill and sync are idempotent; deduplication and provenance work; full-text results cite source pages                  |
| 4. Research workspace  | Stable record pages, better result navigation, citations and saved research utilities       | P1/P2                                   | A researcher can find, inspect, cite and navigate verified related Gazette records                                        |
| 5. Trust and hardening | Provenance warnings, security, accessibility, performance and operations                    | P0/P1                                   | No unresolved critical security/accessibility issues; test evidence, monitoring and recovery policy exist                 |
| 6. Release             | Explicit access decision, acceptance suite, runbook and controlled pilot                    | P0/P1                                   | Access mode approved; release suite green; rollback and recovery steps documented; sign-off recorded                      |

## Phase 0 — Foundation

**Current state:** the initial foundation and the verified search/PDF research release are deployed. The repository has SvelteKit 3, Svelte 5, TypeScript, Tailwind CSS v4, the Vercel adapter, official department/classification filters, a tested portal parser, a PDF proxy/reader, page-linked text search, local bookmarks and metadata discrepancy warnings.

Completed baseline items:

- SvelteKit 3 and Vercel project setup.
- Initial search workspace and result cards.
- Catalogue of 111 department options and 14 classification options inspected on 1 December 2026.
- Initial GET API route and PDF link handling.
- Production deployment marked READY.

Still requiring verification:

- Responsive layout, keyboard focus, contrast, zoom and touch targets on actual viewports/devices.
- Search URL restoration, pagination and Back/Forward behavior.
- Live parser behavior across different portal responses.

## Phase 1 — Reliable Gazette ingestion

**Why first:** the current endpoint contains an initial HTML parser, but it is not yet protected by a fixture suite. Upstream markup and pagination can change. Search accuracy must be predictable before expanding the corpus.

Work sequence:

1. Save sanitized HTML fixtures for the default listing, several filters, page 2, empty results and malformed rows.
2. Extract the parser into a pure, independently testable server-side module.
3. Keep strict validation for department/classification IDs, date, search text, page number and trusted PDF paths.
4. Make pagination calculations robust; do not infer total pages from only the current page or accept malformed page links. **Verified for the current Excise result set:** captured pages 1–3 contain ten rows each and captured page 20 contains one row; the parser exposes a next-page signal for full pages and stops on the short page.
5. Add parser unit tests and API-handler integration tests with mocked upstream responses. **Implemented:** 34 tests now cover validation, upstream errors/timeouts, empty listings, PDF range handling, allowed redirects and redirect escapes.
6. Run a controlled live smoke-test matrix across default, Excise, classification, page 2 and combined filters. **Implemented:** the production matrix passed on 2 December 2026; the scheduled/manual workflow now also checks a real PDF byte range.
7. Make CI deterministic with a committed lockfile and `npm ci`; run type checking, lint, tests and build. **Implemented:** hosted CI on `main` is green; the hardening PR must pass its own run before merge.
8. Retain shared CDN caching and graceful errors; use only one bounded retry for transient HTTP 429/5xx and fetch-level network failures. Cancel retryable response bodies before retrying, keep per-attempt timeouts, and never retry validation, content-type, oversized-response or timeout failures. PR #26 implements and tests this policy.

**Exit gate:** every stored fixture returns its expected Gazette number, title, classification, department, displayed date and allowed PDF link; API validation and error tests pass; the live smoke-test report is stored in the repository; GitHub Actions and Vercel checks are green.

## Phase 2 — PDF intelligence

1. Validate PDF fetch responses, content type, size limits and range support.
2. Build an embedded viewer with page navigation, zoom, download and open-original fallbacks.
3. Extract searchable PDF text while preserving page boundaries and extraction status.
4. Detect image-only/scanned PDFs and benchmark OCR before choosing an implementation.
5. Implement OCR only after its accuracy, cost and Vercel execution constraints are measured.
6. Compare extracted PDF evidence with listing metadata and flag possible mismatches.

**Exit gate:** a representative set of text-based and scanned Gazette PDFs opens; extracted text maps to pages; failed extraction is visible; known metadata mismatches are flagged with evidence. The original PDF remains unchanged and authoritative.

## Phase 3 — Indexed Gazette archive

**Architecture decision (9 December 2026): metadata-only archive.** Index Gazette metadata only and link directly to the official Government PDF. Retain the official listing URL, PDF URL, SHA-256 fingerprint, file size, timestamps and source-document relationships. Do not store PDF binaries, extracted page text, OCR output or page-level extraction tables in Neon. PDF text extraction and optional OCR remain user-initiated browser features in the PDF reader.

1. Neon PostgreSQL is provisioned and connected through the Vercel Marketplace; migration `0001_initial.sql` is applied to production.
2. The typed Drizzle schema, validated Gazette metadata normalization, bounded one-page ingestion, atomic identity-key upsert, resumable cursor and run ledger are implemented.
3. Verified PDF fetching reuses the official URL allowlist, bounded redirects and 25 MB response cap. SHA-256 and byte size are persisted; PDF bytes are discarded after hashing. Duplicate content reuses a source-document identity while preserving distinct Gazette records.
4. Daily Vercel Cron runs metadata ingestion at 02:00 UTC and PDF fingerprinting at 03:00 UTC. Each metadata invocation handles at most one page (ten records); each fingerprint invocation handles up to three PDFs within a shared 50-second budget.
5. The production archive currently has 80 Gazette records, one fingerprint and one primary-PDF link. The ingestion cursor is page 9. Confirm the final portal page, completion status, and full record count before declaring historical backfill complete.
6. Validate representative metadata queries, filters, pagination, stable detail routes, official PDF links and source provenance against production data.
7. Maintain explicit warnings for portal/PDF discrepancies; never silently correct portal metadata or infer legal effect.

**Exit gate:** every available portal listing is represented with stable identity and official source links; ingestion is replay-safe and complete; every fingerprinted PDF has verified SHA-256 and byte-size provenance; representative metadata search and detail routes pass production checks.

## Phase 4 — Research workspace

1. Add stable Gazette detail URLs with metadata and PDF reader.
2. Add sorting, result counts and matched-text highlighting.
3. Add accurate citation copy/export with page references where available.
4. Add recent searches and local bookmarks with clear-history controls.
5. Link amendments, corrigenda and related Gazettes with a visible relationship type and evidence.
6. Consider private notes/collections only after approving account and access requirements.

**Exit gate:** a researcher can move from a query to the original document, cite a specific source page and navigate related records without losing provenance.

## Phase 5 — Trust and production hardening

- **Data integrity:** show whether a field came from portal metadata or PDF extraction; surface disagreements and confidence limits.
- **Security:** review SSRF, allowlists, arbitrary URL fetching, XSS, input bounds, rate limits, response size, headers and scheduled-route authentication.
- **Accessibility:** audit against WCAG 2.2 AA, including keyboard, screen reader, focus order, contrast, 200% zoom, reduced motion and touch targets.
- **Performance:** test large PDFs, mobile networks, memory use and Core Web Vitals before adding heavy dependencies.
- **Observability:** trace API and ingestion failures in Vercel logs; add actionable monitoring for scheduled sync.
- **Operations:** document backups, retention, deletion, restore tests and source-file policy.

**Exit gate:** critical security/accessibility issues are resolved; test evidence exists; ingestion and API failures are observable; backup and recovery policy is documented and tested.

## Phase 6 — Release

1. Decide whether the product is public or restricted; then configure the domain and Vercel deployment protection deliberately. Do not disable existing protection by assumption.
2. Run a fixed end-to-end acceptance suite containing normal, empty, malformed, scanned and known-mismatch cases.
3. Write deployment, rollback, ingestion and troubleshooting runbooks.
4. Conduct a controlled pilot and record feedback.
5. Sign off production only when phase exit gates pass and known limitations are documented.

## Immediate execution order

The next cycle should close the remaining data-completion and independent release-evidence gaps:

1. Confirm that the scheduled metadata ingestion on 10 December advances beyond page 9 or completes cleanly; inspect the official portal's final-page signal before declaring the historical corpus complete.
2. Confirm the scheduled fingerprint run processes up to three records and advances the outstanding count without duplicate links or partial database writes. Continue observing scheduled runs; do not manually invoke production cron or expose `CRON_SECRET`.
3. Run representative production archive searches for Gazette number, title, department, classification and date; verify pagination, stable detail routes and official PDF destinations.
4. Complete desktop browser and physical Android/iOS QA for the PDF reader, bookmarks, local text extraction and OCR, including keyboard and screen-reader flows.
5. Complete CSP/worker runtime checks, independent SSRF/XSS/header review, WCAG 2.2 AA assessment, performance/memory tests, and backup/restore plus monitoring/alert ownership evidence.
6. Decide whether archive/detail routes should remain `noindex,nofollow` or become public. Do not change access protection or deployment settings without explicit approval.

## Scope boundaries

Not in the initial critical path: generative summaries, embeddings/semantic search, user accounts, team sharing, private collections, bulk PDF mirroring and a separate search service. Revisit these only when the core Gazette data and PDF pipeline are reliable and measurable requirements justify them.

## Tracking

- **Editable tracker:** use the companion Gazette Desk Implementation Tracker workbook shared with this roadmap; it contains the dashboard, dropdown statuses, dependencies, acceptance criteria and estimate fields.
- **Repository task register:** [IMPLEMENTATION_TRACKER.md](IMPLEMENTATION_TRACKER.md).
- Task IDs are stable and should be reused in commits, pull requests and future issues.
- Status definitions and update rules are in the tracker workbook's **How to Use** sheet.


## Gazette PDF archive and text indexing — 4 December 2026

- **PR #78 (merged as `f2d715f6`):** adds an authenticated one-PDF-per-request archive endpoint. Production archived the first PDF successfully and its SHA-256, byte size, `source_documents` row and `primary_pdf` relationship were verified directly in Neon.
- **PR #79 (merged as `a9aedbb0`):** adds migration 0002 for per-document extraction leases/cursors; reuses the existing PDF.js dependency's Node legacy build; extracts at most ten pages per authenticated invocation, up to 200 pages / one million characters per PDF; upserts page text idempotently into `gazette_pages`; and makes it available to existing PostgreSQL full-text search. Image-only PDFs are marked `needs_ocr`, not falsely marked complete. Its GitHub Actions CI run #47116226859 passed.
- **Queue contention follow-up (feature branch):** claim races now retry the next queued document up to three times; an endpoint that cannot claim work checks the queue before returning, so it reports HTTP 202 / `pending` when work remains rather than a false `completed` state. The source-level regression check is committed on `feat/gazette-search-improvements`.
- **Production boundary:** migration `database/migrations/0002_document_text_extractions.sql` is not yet applied to production Neon. No extraction cron is configured and no broad PDF backfill has started. After the migration is separately approved and applied, verify extraction only against the already archived first PDF.
- **Acceptance:** confirm extracted `gazette_pages` rows and accurate page numbers; verify image-only pages remain empty with status `needs_ocr`; find the expected page through archive full-text search; replay a batch without duplicate page rows; and confirm concurrent claims remain lease-fenced.


## Gazette detail source-document grouping — 4 December 2026

- The Gazette detail page now groups extracted text by linked source PDF, shows the recorded relationship type, and preserves source documents even when no page text has been extracted yet.
- Page-level source links and citations use the exact PDF associated with that extracted page. This avoids ambiguous page references when a Gazette record has multiple linked PDFs.
- Implementation is committed on `feat/gazette-search-improvements` and passes GitHub Actions CI. Manual browser and screen-reader verification remains pending until Vercel preview capacity is available.


## Gazette detail unavailable-state compatibility — 4 December 2026

- The Gazette detail loader now returns an empty `documents` collection in its database-unavailable fallback, matching the source-PDF grouping contract used by the page.
- A regression test covers the fallback data shape. GitHub Actions run #47287303258 passed with 210 tests passed, 0 failed and 5 skipped; Svelte diagnostics, formatting and production build also passed.
- Manual browser and assistive-technology verification remains part of Phase 5 QA. No Vercel or GitHub Pages deployment was triggered.

## Archive matched-page source provenance — 4 December 2026

- Full-text search now returns the exact source PDF URL and recorded relationship type for the page that produced the best match. Archive result page links therefore open the matched document at its page number, including when the match is in an amendment, corrigendum, attachment or other linked PDF.
- The original Gazette PDF remains a separate primary-source action. Search excerpt, matched page, PDF URL and relationship label use identical deterministic tie-breaking, including document ID and extraction method.
- Regression tests cover selected provenance fields, shared SQL ordering and the archive page-link helper.
- GitHub Actions run [#47296628638](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47296628638) passed: Svelte diagnostics 0 errors / 0 warnings, Prettier passed, 217 tests (212 passed, 0 failed, 5 skipped) and production build passed.
- This is code and automated-test evidence only. The production archive remains subject to its ingestion gate; live indexed data behavior, browser/device rendering and assistive-technology verification have not been asserted. No deployment or production data operation was performed.

## Linked source-document deduplication — 4 December 2026

- Gazette detail pages now show one entry per unique linked source PDF. When a PDF has multiple relationship rows for the same Gazette record, the primary relationship wins; otherwise a stable lexical tie-break selects the relationship and its matching evidence note.
- Full-text archive result selection now uses the same relationship-type tie-break for matched page, source URL, relationship label and excerpt, avoiding row-order-dependent provenance.
- Regression coverage includes duplicate document links, primary relationship preference, stable secondary relationship selection and search query ordering.
- GitHub Actions run [#47356026467](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47356026467) passed: Svelte diagnostics 0 errors / 0 warnings, Prettier passed, 219 tests (214 passed, 0 failed, 5 skipped), production build passed.
- This is automated code validation only; production data behavior and browser/device/assistive-technology rendering have not been verified. No deployment or production data operation was made.

## PDF viewer keyboard focus fallback — 4 December 2026

- The PDF viewer now keeps focus on the dialog container if no tabbable controls are available, including when Tab or Shift+Tab is pressed. Existing first/last-control wrapping and normal in-dialog keyboard navigation are preserved.
- Regression tests cover the empty-dialog fallback in both directions.
- GitHub Actions run [#47358091746](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47358091746) passed: Svelte diagnostics 0 errors / 0 warnings, Prettier passed, 219 tests (214 passed, 0 failed, 5 skipped), and production build passed.
- **Remaining QA gate:** actual keyboard operation, screen-reader announcements, browser compatibility, responsive layout and physical Android/iOS testing remain unverified until a Vercel preview can be inspected. No deployment or production data operation was performed.

## Multi-document Gazette detail completeness — 4 December 2026

- Gazette detail extraction queries now cap the number of distinct pages independently per linked source PDF, instead of applying a single 200-row limit to all linked PDFs together. This prevents a large primary document from silently hiding extracted pages belonging to amendments, corrigenda or attachments.
- Source-document page rows and recorded Gazette relationships now have explicit deterministic ordering. Regression tests cover the per-document page bound and relationship ordering.
- GitHub Actions run [#47358564154](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47358564154) passed: Svelte diagnostics 0 errors / 0 warnings, Prettier passed, 221 tests (216 passed, 0 failed, 5 skipped), and production build passed.
- No production data operation or deployment was performed. Live database query-plan/data validation and browser/device/assistive-technology QA remain outstanding.

## Archive sort stability and PostgreSQL null ordering — 4 December 2026

- Archive search sort modes now use explicit PostgreSQL `NULLS LAST` expressions supported by the installed Drizzle version. Stable record-ID tie-breakers remain in every sort mode.
- Regression coverage verifies all five sort modes keep undated records last and use stable record-ID ordering.
- GitHub Actions run [#47391192911](https://github.com/leenusdarnal/sikkim-gazette-research-desk/actions/runs/47391192911) passed: Svelte diagnostics 0 errors / 0 warnings, Prettier passed, 222 tests (217 passed, 0 failed, 5 skipped), and production build passed.
- Live database data behavior and rendered visual/accessibility QA remain unverified. No deployment or production data operation was performed.



## Production extraction rollout — 5 December 2026

- Production Neon migration 0002 has been applied additively. The existing archived source PDF is queued for extraction; its canonical URL and SHA-256 identity were not changed.
- PR #88 UI remediation is merged. PR #89 is being rebased onto the new main head so its atomic lease and batch-integrity fix can be merged without overwriting PR #88 documentation.
- Controlled production extraction will follow the deployed atomicity fix. Preview deployments remain disabled; owner authorized production rollout.


## Metadata-only architecture and production checkpoint — 9 December 2026

This decision supersedes earlier Phase 3 references to PostgreSQL page-text storage, extraction queues, migration 0002, server-side OCR indexing and page-snippet search. Those features are not part of the approved archive scope and were removed from the application. The browser PDF reader may still extract selectable text or run optional OCR locally after the user opens a PDF; this is not persistent archive indexing.

PR #93 is merged and production deployment `dpl_4pgaYdABGwYs2sno5apkheSetGe4` is READY. GitHub Actions run #672 passed checks, lint, tests and build. Production health/readiness and homepage/archive smoke checks passed; unauthenticated cron access returned HTTP 401. No authenticated cron was manually invoked. At the latest Neon audit, counts were 80 Gazette records, one source-document fingerprint, one primary-PDF relationship and 79 records awaiting fingerprints. The ingestion ledger was at page 9 with 80 seen/inserted and zero failures. The next scheduled metadata and fingerprint jobs are 10 December 2026 at 07:30 IST and 08:30 IST respectively.
