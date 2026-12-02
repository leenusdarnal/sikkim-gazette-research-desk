# Gazette Desk

A SvelteKit 3 research interface for discovering Sikkim Government Gazette records from the official portal.

## Platform

The application is built and deployed on Vercel:

- SvelteKit 3 with Svelte 5 and TypeScript
- Vercel adapter and Vercel Functions for server-side routes
- Vercel deployments, previews, build logs and environment configuration
- Vercel Functions for the listing API and PDF proxy
- Vercel-native/Marketplace storage only after persistence requirements, cost and recovery are approved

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
- Compare Gazette number, date and department in the portal listing with the readable first-page PDF header when the in-app reader opens; preserve both sources and flag potential discrepancies.
- Flag an exact PDF URL reused by multiple rows on the current results page without merging or deleting any portal row.
- Copy a source citation and save up to 200 records locally in the current browser profile.
- Preview PDFs through a same-origin endpoint restricted to official Sikkim Gazette URLs, with byte-range validation and a 25 MB hard body cap.
- Switch between System, Light and Dark appearance modes.

The portal currently renders a `NaN` last-page marker. Gazette Desk therefore uses the observed ten-row page size to expose a conservative next-page signal; it does not display an invented total page count.

During production verification on 2 December 2026, two source mismatches were identified. Gazette No. 384 was listed as 27 Nov 2026 while its PDF header showed 10 Aug 2026. Gazette No. 347 was listed under Excise Department on 22 Aug 2025, but the linked PDF header identifies Gazette No. 347 dated 16 Aug 2008 and Land Revenue and Disaster Management Department. Gazette Desk flags these as potential metadata/attachment discrepancies; it does not determine legal issue date or effect. Verify the complete original document and issuing record.

## Known limitations

- Scanned/image-only PDFs are detected by very low extracted text. The in-app reader offers opt-in OCR for the first page to help compare Gazette metadata; OCR of the complete document is not implemented. The first-page OCR engine, worker and WASM core are pinned to Tesseract.js 7.0.0; English trained data is fetched from the documented 4.0.0 dataset path. They run in the browser worker, while the PDF itself is not uploaded. A strict Content Security Policy must allow the required script/CDN connections and blob workers.
- Text extraction is bounded to 200 pages or 1 million characters per PDF session.
- Bookmarks are local to a browser/device; they are not synchronized.
- There is no persistent Gazette index, scheduled backfill, user account, or shared collection yet. These require a separate Vercel-compatible storage/provider decision.
- The fixture set now includes real Excise portal captures for pages 1, 2, 3 and 20. The page-20 capture contains one record and tests the final-page signal. More real captures are still needed for other departments, classifications, empty results and malformed upstream markup.
- Repeated-PDF detection currently covers the visible result page only; archive-wide canonical URL/content-hash deduplication requires the future indexed archive.
- The live smoke command checks the production listing API for default, Excise, classification, page 2 and combined filters, then verifies a real 1 KB PDF byte-range response. It can be run against another deployment by setting `GAZETTE_DESK_BASE_URL`.
- Cross-browser and physical Android/iOS accessibility/performance checks remain outstanding. Scanned-PDF OCR is not implemented.
- **Deployment note (2 December 2026):** latest `main` is `cb924905`, but Vercel's production deployment is still on commit `7940809` because new builds are being rejected by the account build-rate limit. GitHub Actions verifies the merged code; the latest changes are not yet live.

## Project planning

- [Implementation roadmap](ROADMAP.md) — phased delivery order, dependencies and release gates.
- [Implementation tracker](IMPLEMENTATION_TRACKER.md) — stable task IDs and repository-visible status.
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
