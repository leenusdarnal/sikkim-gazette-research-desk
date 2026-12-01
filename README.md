# Gazette Desk

A SvelteKit research interface for discovering Sikkim Government Gazette records from the official portal.

**Status:** initial application foundation. Search currently retrieves and parses portal listing metadata; PDF content verification, OCR, persistent indexing and advanced research features are planned and are not yet implemented.

## Stack

- SvelteKit + Svelte 5 + TypeScript
- Vercel adapter
- Cheerio for server-side HTML parsing
- GitHub Actions for type-check and build verification

## Development

```sh
npm install
npm run dev
```

## Verification

```sh
npm run check
npm run build
```

## Source

Official Gazette portal: https://www.sikkim.gov.in/mygovernment/gazettes

The application is an independent research interface and is not an official Government of Sikkim website. The original Gazette PDF is the primary source. Portal listing metadata may be incomplete or inconsistent with the linked PDF; verify the document itself before citing or relying on it.

## Roadmap

1. Harden portal parsing against upstream markup changes and add fixture-based tests.
2. Verify Gazette metadata against extracted PDF text; flag mismatches for review.
3. Add PDF preview, text extraction and OCR fallback for scanned documents.
4. Build an incremental Gazette index and full-text search.
5. Add source provenance, duplicate detection, saved records and export.
6. Add accessibility, mobile and cross-browser end-to-end tests.
