# Gazette Desk — Implementation Tracker

**Snapshot:** 2 December 2026  
**Task count:** 46  
**Completed:** 14 · **In progress:** 4 · **Needs verification:** 5 · **Decision needed:** 4 · **Not started:** 19 · **Blocked:** 0

Use this file as the repository-visible status register. The downloadable workbook provides the fuller acceptance criteria, owner and estimate fields, dashboard formulas and editable dropdowns. Keep task IDs stable across this file, workbook, commits, PRs and future issues.

## 2 December 2026 implementation notes

Implemented in PRs #2–#8, all merged into `main`:

- Pure Gazette HTML parser, calendar-safe date normalization and strict official PDF host/path validation.
- Query validation for department, classification, date, search length and page bounds.
- First-page PDF metadata comparison for Gazette number, date and issuing department, run automatically when the in-app reader opens. Gazette No. 347's Excise-to-Land-Revenue attachment is an exact regression case.
- Result cards explain that the Original PDF link opens the government file directly; the in-app reader performs the first-page comparison.
- Real portal fixtures captured 2 December 2026 for Excise pages 1, 2, 3 and 20. Tests verify ten-row continuation, the one-row final page, repeated Gazette No. 455 rows with the same PDF URL and repeated Gazette No. 468 rows with different PDF URLs.
- Current-page reused-PDF-link warning, without deduplicating or merging portal rows.
- 44 automated tests pass on the latest PR #8 revision. Svelte diagnostics report 0 errors/0 warnings, Prettier passes and the Vercel adapter build passes on Node 22.17.0.
- A live production smoke matrix previously passed six checks on 2 December 2026: five listing cases covering 44 records and 44 allowlisted PDF links, plus a PDF proxy byte-range check returning HTTP 206 with a valid PDF signature and Content-Range.
- Same-origin PDF proxy (25 MB cap, byte ranges, bounded official-host redirects), PDF.js reader, page-linked selectable-text extraction/search and device-local bookmarks.
- Lockfile, formatter configuration and deterministic CI.

**Deployment constraint:** latest `main` is `cb924905`; the READY production deployment is still on older commit `7940809`. Vercel currently rejects new deployments with a build-rate-limit status. The merged code is CI-verified but has not yet been deployed.

**Remaining evidence gaps:** additional fixtures for other departments/classifications, empty results and malformed markup; real-browser PDF reader/bookmark interaction tests; physical Android/iOS and Firefox/Safari accessibility/performance review; OCR; persistent indexing; scheduled ingestion; security/accessibility review; monitoring and recovery documentation. Current-page repeated-link detection is not archive-wide deduplication. Metadata and duplicate warnings are research aids, not legal conclusions.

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
| GD-101 | Phase 1 | Capture sanitized HTML fixtures for default, filtered, paginated and empty results | P0       | In Progress        | GD-004                                         |
| GD-102 | Phase 1 | Refactor HTML parsing into a testable pure parser module                           | P0       | Done               | GD-101                                         |
| GD-103 | Phase 1 | Match portal row layout, date input and Gazette-number header handling             | P0       | Done               | GD-004                                         |
| GD-104 | Phase 1 | Make page count and page navigation robust                                         | P0       | Done               | GD-101; GD-102                                 |
| GD-105 | Phase 1 | Validate query parameters and normalize date formats safely                        | P0       | Done               | GD-103                                         |
| GD-106 | Phase 1 | Add parser unit tests and PDF URL allowlisting tests                               | P0       | Done               | GD-101; GD-102                                 |
| GD-107 | Phase 1 | Add API integration tests for filters, errors, timeout and empty results           | P0       | Done               | GD-105; GD-106                                 |
| GD-108 | Phase 1 | Run documented live smoke tests across representative queries                      | P0       | Done               | GD-107                                          |
| GD-109 | Phase 1 | Add lockfile and deterministic CI with check, lint, tests and build                | P0       | Done               | GD-106; GD-107                                  |
| GD-110 | Phase 1 | Add bounded retry, cache policy and graceful upstream failure handling             | P1       | In Progress        | GD-107; GD-108                                 |
| GD-201 | Phase 2 | Verify PDF responses, content type, size and range support                         | P0       | Done               | GD-108                                         |
| GD-202 | Phase 2 | Build embedded PDF viewer with download/open-original fallbacks                    | P1       | Needs Verification | GD-201                                         |
| GD-203 | Phase 2 | Extract searchable PDF text while retaining page boundaries                        | P0       | Needs Verification | GD-201                                         |
| GD-204 | Phase 2 | Detect scanned PDFs and benchmark OCR approaches                                   | P1       | Not Started        | GD-203                                         |
| GD-205 | Phase 2 | Implement bounded OCR fallback for scanned Gazettes                                | P1       | Not Started        | GD-204                                         |
| GD-206 | Phase 2 | Compare extracted PDF content with listing metadata                                | P0       | In Progress        | GD-203                                         |
| GD-301 | Phase 3 | Choose a Vercel Marketplace PostgreSQL provider after cost/limits review           | P1       | Decision Needed    | GD-108; GD-203                                 |
| GD-302 | Phase 3 | Design Drizzle schema for Gazettes, files, pages, versions and runs                | P1       | Not Started        | GD-301; GD-203                                 |
| GD-303 | Phase 3 | Build idempotent backfill and incremental ingestion                                | P1       | Not Started        | GD-302; GD-206                                 |
| GD-304 | Phase 3 | Schedule incremental sync using Vercel Cron                                        | P1       | Not Started        | GD-303                                         |
| GD-305 | Phase 3 | Add canonical URL and content-hash duplicate detection                             | P1       | Not Started        | GD-302; GD-303                                 |
| GD-306 | Phase 3 | Evaluate Vercel Blob for cached PDFs and extraction artifacts                      | P2       | Decision Needed    | GD-301; GD-203                                 |
| GD-307 | Phase 3 | Implement full-text search with ranked snippets and facets                         | P1       | Not Started        | GD-302; GD-303                                 |
| GD-401 | Phase 4 | Create stable Gazette detail page with metadata and viewer                         | P1       | Not Started        | GD-202; GD-302                                 |
| GD-402 | Phase 4 | Add result sorting, counts and matched-text highlighting                           | P1       | Not Started        | GD-307                                         |
| GD-403 | Phase 4 | Build citation copy/export with page references                                    | P1       | Not Started        | GD-401; GD-203                                 |
| GD-404 | Phase 4 | Add recent searches and local bookmarks                                            | P2       | Needs Verification | GD-401; GD-402                                 |
| GD-405 | Phase 4 | Link amendments, corrigenda and related Gazettes                                   | P1       | Not Started        | GD-206; GD-307                                 |
| GD-406 | Phase 4 | Evaluate private notes and saved research collections                              | P2       | Decision Needed    | GD-301; GD-404                                 |
| GD-501 | Phase 5 | Add source provenance and discrepancy warning states                               | P0       | In Progress        | GD-206; GD-302                                 |
| GD-502 | Phase 5 | Review SSRF, allowlists, XSS, input bounds, rate limits and headers                | P0       | Not Started        | GD-107; GD-201; GD-303                         |
| GD-503 | Phase 5 | Complete WCAG 2.2 AA audit and remediate critical issues                           | P1       | Not Started        | GD-006; GD-401; GD-402                         |
| GD-504 | Phase 5 | Test Core Web Vitals, large PDFs, mobile networks and memory                       | P1       | Not Started        | GD-202; GD-307; GD-401                         |
| GD-505 | Phase 5 | Add production error and scheduled-ingestion monitoring                            | P1       | Not Started        | GD-304                                         |
| GD-506 | Phase 5 | Document backup, retention, deletion and recovery policy                           | P1       | Not Started        | GD-301; GD-302; GD-303                         |
| GD-601 | Phase 6 | Decide public/private access, domain and Vercel protection settings                | P1       | Decision Needed    | GD-502; GD-503                                 |
| GD-602 | Phase 6 | Run end-to-end acceptance against a fixed Gazette test set                         | P0       | Not Started        | GD-108; GD-206; GD-401; GD-403; GD-503; GD-504 |
| GD-603 | Phase 6 | Write deployment, rollback, ingestion and troubleshooting runbook                  | P1       | Not Started        | GD-304; GD-505; GD-506                         |
| GD-604 | Phase 6 | Complete controlled pilot and production sign-off                                  | P0       | Not Started        | GD-601; GD-602; GD-603                         |

## Current next-up sequence

1. **GD-101 / GD-104** — add real filtered, empty and page-two fixtures; verify the ten-row pagination heuristic against the live portal.
2. **GD-110** — decide whether a tightly bounded retry is justified; do not retry blindly or amplify upstream load.
3. **GD-202 / GD-203 / GD-404** — run real-browser PDF reader, text search, citation and bookmark QA.
4. **GD-204 / GD-205** — benchmark OCR on representative scanned Gazettes before selecting and implementing an engine.
5. **GD-301 / GD-306** — provision the approved Vercel Marketplace database/storage integrations only after account authorization and cost/recovery review.
6. **GD-502 / GD-503 / GD-504** — complete independent security, accessibility and device/performance reviews.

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
