# Gazette Desk

A SvelteKit 3 research interface for discovering Sikkim Government Gazette records from the official portal.

## Platform

The application is built and deployed on Vercel:

- SvelteKit 3 with Svelte 5 and TypeScript
- Vercel adapter and Vercel Functions for server-side routes
- Vercel deployments, previews, build logs and environment configuration
- Vercel Blob for document/object storage when persistent copies are introduced
- Vercel Marketplace storage integrations only where a dedicated database or queue is required



## Requirements

- Node.js 22.17 or newer
- npm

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
