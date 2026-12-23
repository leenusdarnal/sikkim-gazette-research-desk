# Self-contained application and performance policy

## Product boundary

Gazette Desk is a same-origin research interface. Visitors should remain inside the application for search, document viewing, citations, archive records and related-record navigation.

- Application links are local routes.
- Gazette PDFs are delivered through the restricted same-origin PDF endpoint.
- The browser must not open the Government portal, raw PDF URLs or third-party sites in a new tab.
- The browser must not download executable scripts, workers, fonts or OCR language data from public CDNs at runtime.
- The official Government Gazette portal remains the authoritative upstream source. Server-side retrieval is necessary for live search and the in-app PDF proxy; it is not external browser navigation.

## Performance decisions

- Keep the PDF reader behind a dynamic import. The main search experience must not pay the PDF.js bundle cost before a visitor opens a document.
- Keep PDF.js worker assets bundled with the application.
- Use the generated Gazette metadata `tsvector` and its existing GIN index for archive text search. Rank matching results with PostgreSQL `ts_rank` when relevance sorting is selected.
- Preserve bounded result pages, bounded PDF range requests, upstream response limits, and shared-cache headers.
- Avoid loading a large OCR runtime on every visit. OCR remains unavailable in the self-contained browser build until its engine, worker, WASM core and language data can be shipped as versioned local assets and tested as one release unit. Do not silently fall back to a public CDN.
- Keep archive metadata and PDF bytes separate. The database stores metadata and document fingerprints, not full PDF contents.

## External navigation regression contract

The application component test scans Svelte routes and shared components and fails if it finds:
- a link opening a new tab;
- a hard-coded external HTTP(S) anchor;
- a direct link to a raw `pdfUrl` or `sourceUrl` field.

The policy does not remove the official server-side source integration, source provenance, or canonical URL validation. Removing those would disconnect the live search and PDF reader from their authoritative records.

## Audit limitations

This change improves architecture and removes browser-side third-party loading paths. It does not claim a measured percentage improvement in Core Web Vitals. Performance acceptance must use production Lighthouse runs and real-user measurements after deployment, comparing the same routes, device profile, cache state and network conditions.
