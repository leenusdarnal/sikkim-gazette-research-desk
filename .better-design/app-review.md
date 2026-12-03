# Better Design audit — Sikkim Gazette Research Desk

**Review date:** 3 December 2026  
**Scope:** Home search (`/`), indexed archive (`/archive`), Gazette detail (`/gazette/:id`), shared theme tokens and primary navigation.

## Method and evidence

- Reviewed the route source and shared CSS from the repository's `main` branch.
- Used Better Design whole-app review guidance, comprehension checks, design-system extraction and first-visit task definition.
- The comprehension checks were source/copy reviews, not live visitor sessions.
- No real browser walkthrough, physical-device test, screen-reader session or deployed responsive-width capture was completed. Those remain verification tasks.

## Findings and actions

| Priority | Finding | Evidence | Action |
|---|---|---|---|
| P1 | Archive search presents all filters and sorting alongside the main query field, increasing initial visual complexity. | `src/routes/archive/+page.svelte` | Moved department, classification, date and sorting controls into a disclosure labelled “Filters and sorting”; it opens automatically when advanced filters are active. |
| P1 | “Listing metadata” and “Portal date” are technical/ambiguous labels. | `src/routes/gazette/[id]/+page.svelte` | Renamed to “Gazette details” and “Date listed on official portal”. |
| P1 | The archive unavailable state used wording that implied the database was never connected. That is stale now that Neon is provisioned. | Archive route copy and `src/routes/archive/+page.server.ts` fallback | Changed the visible heading to “Indexed archive is temporarily unavailable”. The underlying server error still needs a separate runtime-aware review. |
| P2 | Navigation and page shells are not fully consistent across home, archive and detail. | Route headers | Keep as a follow-up; align shared header and mobile navigation without removing direct routes. |
| P2 | Home page introductory content and controls need a rendered density review. | `src/routes/+page.svelte` | Follow up with actual desktop/mobile captures before making structural changes. |

## Accessibility and terminology review

- Archive search inputs and select controls are wrapped in visible labels.
- Active-filter removal links include screen-reader text.
- Gazette detail actions are text-labelled; the initial concern about icon-only controls was not substantiated by the inspected source and is not treated as a confirmed defect.
- Preserve visible keyboard focus and the existing light/dark theme tokens.
- Expand abbreviations such as OCR at first use in user-facing explanatory copy where practical.

## Existing design direction

Retain the existing calm institutional palette and SvelteKit + Tailwind CSS v4 implementation. Prefer clearer hierarchy, restrained surfaces, readable contrast and consistent spacing over a wholesale visual redesign.

## Remaining verification

1. Run Svelte diagnostics, Prettier, unit tests and production build.
2. Capture `/`, `/archive` and `/gazette/:id` at 390px, 768px, 1440px and 1728px.
3. Test advanced filters with and without active values, including browser back/forward.
4. Verify light and dark theme contrast and focus visibility.
5. Complete keyboard-only and screen-reader checks.
6. Run the real first-visit task: find a record, narrow by filter, open the official PDF and copy a page citation.
7. Confirm the unavailable-state copy against a genuine database outage, not only a mocked state.

## Status

Source-level audit and the initial archive/detail copy improvements are implemented on the audit branch. No production deployment or ingestion operation was initiated.
