# Gazette Desk — ForgeKit UI audit

**Audit date:** 30 December 2026  
**Production URL:** https://gazette-desk.vercel.app  
**Repository application baseline:** `7fc9c965d0d6a43210f21ff4d27bf32a7d8c5436` (application source; tracker-only PR #121 later merged as `f2be239f9520aa05c3127bcc983e85704af44c02`)  
**Design authority:** repository `DESIGN.md`; current design tokens retained.

## Summary

**Three public route screens found and inspected:** `/`, `/archive`, `/gazette/:id`. Their source was reviewed. The shared application shell and PDF reader component were also source-reviewed. Better Design structural review returned PASS for the homepage, shared shell and PDF reader source; it returned FAIL for the archive and detail pages.

**Findings:** 0 critical, 2 serious, 0 moderate, 2 minor. One additional documentation/coverage gap exists in the stale Better Design feature map.

This is a **partial UI audit**, not visual or accessibility acceptance. The production pages were read and route responses checked, but interactive task walkthroughs, geometry capture, contrast measurements, keyboard-only acceptance and screen-reader testing were not completed.

## Scope and evidence

| Screen | Route/source | Evidence |
|---|---|---|
| Homepage / live portal search | `/` — `src/routes/+page.svelte` | Live page read; HTTP 200; source structure PASS; comprehension check |
| Indexed archive | `/archive` — `src/routes/archive/+page.svelte`, `+page.server.ts` | Live page read; HTTP 200; 6,759 records / 338 pages; source structure FAIL; comprehension check |
| Gazette detail | `/gazette/:id` — `src/routes/gazette/[id]/+page.svelte` | Populated detail route read; HTTP 200; source structure FAIL |
| Shared shell | `src/routes/+layout.svelte`, section header/footer | Source reviewed; structure PASS |
| PDF reader | `src/lib/components/GazettePdfViewer.svelte` | Source reviewed; structure PASS; live reader interaction not reached |

The archive displays official PDF links. A known official Gazette PDF was retrieved through the same-origin PDF route and its document text was readable. The detail screen visibly distinguishes portal metadata from the authoritative official Gazette PDF and presents official listing/PDF links and a citation-copy control.

### Source-derived positive evidence

- Homepage: skip link, named main navigation, saved-Gazette and recent-search controls, accessible theme-control name, labelled search region and search input.
- Archive: skip link, named search input, labels for department/classification/date fields, result-count status announcement, empty/error messaging, active-filter removal links and archive pagination navigation.
- Detail: source-provenance warning says the official Gazette PDF is authoritative and portal metadata is an indexing aid; citation-copy control is present.
- PDF reader source has explicit metadata-comparison states including discrepancy review, consistent, partial and not-compared. The comparison remains browser-side.
- The current product design is preserved. No unrelated catalog design system, dependency or framework was introduced.

## Findings

### Serious

#### UI-01 — Optional filter panel hides content behind an accordion

- **Rule:** Better Design `visible-sections`
- **Screen:** `/archive`
- **Source:** `src/routes/archive/+page.svelte:187–196`
- **Evidence type:** Derived (source structure review)
- **Observed:** The department, classification, date and sorting controls are inside a native `<details>` / `<summary>` disclosure. The structural review flags this as page content hidden behind an extra click.
- **Context:** The source intentionally labels these as “Optional refinements” and leaves them collapsed when no filters are active. This is a deliberate density trade-off, not proof that the design is unusable.
- **Smallest proposed fix:** Validate the first-visit task with a real keyboard/touch walkthrough. If people fail to discover filters, replace the disclosure with a visible, compact filter heading and controls; do not expose every optional field by default without evidence.
- **Proof test:** On desktop and 390px/320px mobile, ask a first-time visitor to filter by department and date without coaching; confirm the disclosure is discoverable, keyboard-operable, and preserves selections.

#### UI-02 — Record links underline on hover

- **Rule:** Better Design `underline-hover`
- **Screens:** `/archive`, `/gazette/:id`
- **Source:** `src/routes/archive/+page.svelte:457`; `src/routes/gazette/[id]/+page.svelte:74,289`
- **Evidence type:** Derived (source structure review)
- **Observed:** Record/detail links add hover underline treatments. The structural reviewer flags this repeated pattern on both screens.
- **Smallest proposed fix:** Use the existing row hover and accent-colour treatment for pointer hover; preserve a clearly visible keyboard focus ring and a non-colour-only focus indication.
- **Proof test:** Compare pointer hover, keyboard focus and touch behavior on archive record titles and detail links; verify no loss of link affordance or focus visibility.

### Minor

#### UI-03 — “Metadata” is unexplained insider terminology

- **Rule:** Better Design comprehension / mom test
- **Screens:** homepage and archive
- **Source:** homepage copy in `src/routes/+page.svelte`; archive copy in `src/routes/archive/+page.svelte:130–140`
- **Evidence type:** Inferred from text-only comprehension checks
- **Observed:** The checker flags “metadata” as a term unfamiliar to a first-time visitor. It estimated 18 seconds to explain the homepage and 28 seconds for the archive; these are heuristic copy budgets, not user-study timings.
- **Smallest proposed fix:** Prefer “Gazette details” or explain “metadata” once as “details shown in the official listing, such as title, department and date.”
- **Proof test:** Repeat the comprehension check after any copy change; do not remove legally or operationally important source distinctions.

#### UI-04 — Archive explanation is longer than the comprehension target

- **Rule:** Better Design comprehension / fifteen-second test
- **Screen:** `/archive`
- **Source:** `src/routes/archive/+page.svelte:130–140`
- **Evidence type:** Inferred from text-only comprehension check
- **Observed:** The checker estimated approximately 28 seconds to explain the archive. It also counted six fields, but those fields are inside the collapsed optional-refinements disclosure on the initial view; the six-field count is therefore not confirmed as an initial-screen obstruction.
- **Smallest proposed fix:** Shorten the introductory copy to one clear sentence; keep filter explanations beside the controls that need them.
- **Proof test:** Repeat the copy check and then confirm the first viewport still explains that the archive searches indexed Gazette listing details and opens the official PDF.

## Documentation and coverage gap

### UI-05 — Better Design feature map is stale and invalid for the current reader

- **File:** `.better-design/feature-map.json`
- **Evidence type:** Derived
- **Observed:** The map is dated 3 December 2026 and describes the archive as searching “indexed page text” and the detail page as displaying “extracted page text.” Those descriptions conflict with the approved metadata-only architecture and the explicit OCR-out-of-scope decision. The Better Design feature-map reader rejected the file because it lacks the required `version: 1` field.
- **Smallest proposed fix:** Reconcile the map with the current route tree and approved scope, add the required schema version, and describe only metadata search plus browser-local selectable-text extraction after a PDF is opened. Do not add persistent page text or OCR.
- **Proof test:** The feature-map reader accepts the map and its route/component inventory matches the current SvelteKit route tree.

## Checks not run or not completed

| Check | Status | Reason |
|---|---|---|
| Interactive first-visit walkthroughs (hurry, doubt, small-screen, literal, breaker) | Not run | Better Design generated the five walk scripts, but its instructions require an interactive browser for every step. The connected Browser Use session did not execute; TinyFish could not start because its wallet balance was -$0.05. |
| Search/filter submission, pagination and URL state | Not verified | No interactive browser control was available; source only was reviewed. |
| Browser back/forward and invalid query parameters | Not verified | No interactive browser control was available. |
| Keyboard-only end-to-end task, Escape and focus restoration | Not verified | No interactive browser control was available. |
| Screen-reader output | Not verified | No assistive-technology session was available. |
| 320px/390px geometry and horizontal overflow | Not measured | Firecrawl mobile/narrow captures were produced, but Better Design `inspect-spacing` requires a DOM geometry capture script and a second measurement call; that capture could not be run. |
| Contrast ratios, target sizes and focus-ring measurements | Not measured | Rendered DOM geometry and color sampling were unavailable. |
| PDF reader dialog and large-PDF behavior | Not verified | Source reviewed; live reader flow not opened and no representative large-PDF profile run. |
| Lighthouse performance/accessibility/best-practices/SEO | Pending | Mobile and desktop Lighthouse jobs were started; their inline audits had not completed at report time. No scores are claimed. |
| Independent Semgrep scan | Not run | No usable scan action was available through the connected Semgrep account/tools. |
| Full official portal pagination total | Not refreshed | Official portal returned HTTP 200, but its dynamic page timed out in Browserless and the static scrape did not expose the current `totalRecords` value. |

## Review method and constraints

- Read the repository's ForgeKit instructions and `DESIGN.md`; retained the existing design system and metadata-only product scope.
- Used Better Design app review rules, hierarchy/spacing/search/navigation principles, comprehension checks, feature-map inspection and screen-structure checks.
- Used Firecrawl and Browserless to read the live homepage, archive, detail route and a known PDF; used GitHub source reads for the shared shell and PDF reader.
- Did not edit application code or run destructive/production-changing actions.
- Do not interpret source structure PASS as rendered visual approval, WCAG conformance or end-to-end acceptance.

## Conclusion

The UI has a coherent research workflow and strong source-provenance language, but the archive filter discoverability and repeated hover underline patterns need review. The highest priority is to run real browser task walkthroughs at desktop, 390px and 320px, then decide whether to adjust the optional filter disclosure and hover treatment. Copy refinements and the stale feature map follow. No visual, responsive, accessibility or performance acceptance is claimed until the missing checks above are completed.

---

## Previous 3 December 2026 audit (historical)

The prior audit is retained below for traceability. Its findings and planned actions are historical and must not override the 30 December evidence above.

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

