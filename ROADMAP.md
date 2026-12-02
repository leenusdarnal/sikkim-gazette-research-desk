# Gazette Desk — Implementation Roadmap

**Baseline:** 2 December 2026  
**Repository:** https://github.com/leenusdarnal/sikkim-gazette-research-desk  
**Production:** https://gazette-desk.vercel.app  
**Platform decision:** SvelteKit 3 + Vercel. Cloudflare is not part of this project.

This roadmap is sequence-driven, not date-driven. No delivery dates are promised until task owners and capacity are agreed. The accompanying workbook contains the editable 46-row task tracker, status dashboard, dependencies, acceptance criteria and rough engineering-day estimates.

## Product objective

Build a dependable research interface for Sikkim Government Gazette records. Users should be able to discover a Gazette, inspect the original PDF, search its contents, verify where each extracted fact came from and create accurate citations.

**Source-of-truth rule:** the official Gazette PDF remains authoritative. Portal listing metadata and automated extraction are discovery aids. If listing data and PDF content disagree, show the discrepancy and retain both source values; never silently rewrite the record or infer legal effect.

## Current implementation snapshot — 2 December 2026

The SvelteKit 3 + Tailwind CSS v4 + Vercel application and core research features are implemented. PRs #2–#8 are merged into `main`. The release includes a testable Gazette parser, query/date validation, an official-host-only PDF proxy with bounded allowlisted redirects, a PDF.js reader with page-linked selectable-text search, local bookmarks, first-page number/date/department comparison, result-card source guidance and non-destructive reused-PDF-link warnings.

**Verified on 2 December 2026:** 44 automated tests pass; Svelte diagnostics report 0 errors/0 warnings; Prettier passes; the Vercel adapter build passes on Node 22.17.0. A live production smoke matrix previously passed six checks: five listing scenarios returned HTTP 200 and validated all 44 returned PDF URLs against the official-host/path allowlist; the sixth PDF range request returned HTTP 206, `application/pdf`, the expected `%PDF-` signature and a valid `Content-Range`. New regression fixtures now capture Excise department pages 1, 2, 3 and 20. The one-row page 20 returns `hasNextPage: false`; duplicate Gazette No. 455 rows with the same PDF URL remain separate records; Gazette No. 468 rows with different PDF URLs are not treated as the same attachment.

**Deployment constraint:** latest `main` is `cb924905`; the READY Vercel production deployment is still on commit `7940809`. Vercel currently rejects new deployments with a build-rate-limit status. The latest code is CI-verified but is not yet live.

**Known constraints:** the official portal still renders a `NaN` last-page marker, so the app uses a tested ten-row `hasNextPage` signal rather than inventing a total count. More fixtures are needed for other departments, classifications, empty results and malformed markup. OCR, persistent indexing and automated ingestion remain outstanding. The first-page comparison and reused-link indicators are research aids, not legal conclusions.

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
8. Keep the existing CDN cache/graceful error behavior. A bounded retry is intentionally not enabled until live failure evidence shows it is needed; retries can amplify load on the official portal.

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

1. Select a PostgreSQL provider through the Vercel Marketplace only after documenting pricing, region, plan limits, backups and restore capability.
2. Define Drizzle schema for Gazette records, source files, pages/text, document versions, hashes and ingestion runs.
3. Build resumable, idempotent backfill and incremental ingestion.
4. Schedule bounded incremental sync with Vercel Cron and secure the scheduled route.
5. Deduplicate by normalized source URL and content hash without merging distinct Gazette records.
6. Evaluate Vercel Blob for cached PDFs or extraction artifacts; keep direct official links if caching does not justify its cost.
7. Implement full-text search with ranked snippets, filters and page references.

**Exit gate:** ingestion can be safely re-run, failures can resume, every indexed record has provenance, and a search result links to the exact source PDF/page evidence.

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

The next implementation cycle should focus on the remaining evidence gaps, not repeat completed work:

1. Complete the remaining real fixture corpus for other departments/classifications, empty results and malformed markup (GD-101).
2. Decide and document the retry policy from observed portal failures; retain caching and graceful errors without increasing upstream load (GD-110).
3. Validate the PDF.js reader, page-linked search, keyboard navigation and bookmarks in real Chromium, Firefox and Safari sessions (GD-202/GD-203/GD-404).
4. Benchmark representative scanned Gazettes before selecting an OCR engine (GD-204/GD-205).
5. Resolve the Vercel build-rate limit and deploy the latest CI-verified `main` commit.

## Scope boundaries

Not in the initial critical path: generative summaries, embeddings/semantic search, user accounts, team sharing, private collections, bulk PDF mirroring and a separate search service. Revisit these only when the core Gazette data and PDF pipeline are reliable and measurable requirements justify them.

## Tracking

- **Editable tracker:** use the companion Gazette Desk Implementation Tracker workbook shared with this roadmap; it contains the dashboard, dropdown statuses, dependencies, acceptance criteria and estimate fields.
- **Repository task register:** [IMPLEMENTATION_TRACKER.md](IMPLEMENTATION_TRACKER.md).
- Task IDs are stable and should be reused in commits, pull requests and future issues.
- Status definitions and update rules are in the tracker workbook's **How to Use** sheet.
