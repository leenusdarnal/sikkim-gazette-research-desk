# Full UI audit — Sikkim Gazette Research Desk

**Audit date:** 30 December 2026  
**Product design authority:** repository `DESIGN.md` and existing `src/app.css` tokens.  
**Better Design account usage:** primary account attempted first; second account used successfully for full-app rules, feature-map generation/validation, principle reviews and structural review.

## Audit scope and method

Discovered three user-facing SvelteKit routes from the repository tree: `/`, `/archive`, and `/gazette/:id`. Separate shared surfaces include the global shell/theme toggle, archive empty/unavailable states, detail provenance/citation states, and the PDF reader dialog and its comparison states. API routes were not treated as user-facing screens, but health/readiness and authenticated workers are listed as coverage/operations checks.

Read all available page and server source, the shared layout, PDF reader, header/footer/theme component sources, `src/app.css`, `DESIGN.md`, ForgeKit instructions, the previous audit and tracker. The old Better Design feature map did not validate (missing `version: 1` and superseded persistent-page-text descriptions). A schema-valid metadata-only map was regenerated and validated with Better Design; its three flows correspond to the actual route tree. It is included in the companion map update.

## Finding count

- Critical: 0
- Serious: 2
- Moderate: 0
- Minor: 2
- Coverage/documentation gap: 1

This is a source-led full-app audit with live page/read checks. It is **not** a full rendered visual acceptance: the required DOM geometry captures and interactive first-visit browser runs were not completed. No score or WCAG pass is claimed.

## Positive findings

- The homepage contains skip navigation, named main navigation, accessible search region, theme control, recent-search and saved-record affordances.
- The archive source contains labelled search and filter controls, status messaging for result counts, empty/unavailable state handling and pagination navigation.
- The detail route distinguishes the official Gazette PDF as authoritative evidence from the portal's listing fields, and exposes official source links and a citation-copy control.
- The PDF reader source has explicit states for potential discrepancies, consistent comparison, partial comparison and not-compared outcomes; the metadata comparison remains browser-local.
- The same-origin PDF path was read with a known official PDF and yielded readable document content.
- The live homepage, archive and populated detail route returned HTTP 200; the archive displayed 6,759 records / 338 pages.
- Better Design structural review: homepage PASS; PDF reader PASS; indexed archive FAIL; Gazette detail FAIL. PASS means source structure only.

## Serious findings

### UI-01 — Archive filters require an additional discovery action

- **Rule:** `visible-sections`
- **Evidence:** Derived (Better Design source-structure check)
- **Location:** `src/routes/archive/+page.svelte:187–196`
- **Screens:** `/archive`
- **Finding:** Department, classification, date and sorting controls are placed inside a collapsed `<details>` disclosure. Better Design flags the extra click as hiding content.
- **Impact:** A new researcher may not discover the archive's most useful refinements.
- **Smallest fix to test:** Replace the disclosure with a visible, compact heading and its existing filter fields, keeping the fields grouped and responsive. Validate actual 390px and 320px layouts before committing to this change.
- **Acceptance:** New visitor can find and apply department/date filters without coaching at desktop and mobile, by pointer, touch and keyboard; active selections remain visible and are represented in URL state.

### UI-02 — Hover underline treatment repeated on record/detail links

- **Rule:** `underline-hover`
- **Evidence:** Derived (Better Design source-structure check)
- **Locations:** `src/routes/archive/+page.svelte:457`; `src/routes/gazette/[id]/+page.svelte:74,289`
- **Screens:** `/archive`, `/gazette/:id`
- **Finding:** Archive record titles and Gazette detail links add an underline on hover.
- **Impact:** The interaction departs from the existing row-hover treatment and repeats an inconsistent visual cue.
- **Smallest fix to test:** Use the current row-hover/accent treatment on pointer hover; preserve a strong keyboard `:focus-visible` outline with adequate contrast.
- **Acceptance:** Pointer, keyboard and touch interactions remain understandable; focus indication does not rely on color alone.

## Minor findings

### UI-03 — “Metadata” may be unfamiliar to the public audience

- **Evidence:** Inferred from Better Design text comprehension checks.
- **Locations:** `src/routes/+page.svelte` and `src/routes/archive/+page.svelte:130–140`
- **Finding:** “Metadata” is flagged as insider terminology.
- **Smallest fix to test:** Use “Gazette details” in the public-facing explanation, or briefly define it as listing details such as title, department and date without changing the product's technical architecture.

### UI-04 — Archive purpose takes too long to explain

- **Evidence:** Inferred from text-only comprehension review.
- **Location:** `src/routes/archive/+page.svelte:130–140`
- **Finding:** Better Design estimated a 28-second explanation for the archive; it also counts six filter fields, although those fields are currently inside the disclosure.
- **Smallest fix to test:** Reduce the introduction to one direct sentence explaining that the archive searches collected Gazette listing details and links to the original official PDF.

## Feature map and coverage gap

### UI-05 — Previous Better Design feature map was stale and schema-invalid

- **Evidence:** Measured by the Better Design feature-map reader (validation failure).
- **Location:** `.better-design/feature-map.json`
- **Finding:** The old file lacked `version: 1` and described persistent indexed page text/extracted page text, which conflicts with the metadata-only decision. The regenerated valid map now contains the three current route flows and metadata-only archive scope.
- **Follow-up:** Keep the map updated with route/data/component changes; do not reintroduce persistent PDF text or OCR.

## Per-screen coverage

| Screen / surface | Source review | Better Design structural result | Live evidence | Not yet verified |
|---|---|---|---|---|
| Home `/` | Done | PASS | HTTP 200; page read | Geometry, real task completion, keyboard, screen reader, 320/390 widths |
| Archive `/archive` | Done | FAIL: UI-01 | HTTP 200; 6,759 / 338 visible | Search/filter interaction, URL state, paging, geometry, responsive overflow, keyboard |
| Gazette detail `/gazette/:id` | Done | FAIL: UI-02 | Populated route HTTP 200 | Clipboard result, missing-data states, focus/keyboard, geometry |
| Shared shell/theme | Done | PASS | Source reviewed | Contrast ratios in rendered light/dark themes, menu/keyboard |
| PDF reader/dialog | Done | PASS | Known PDF route readable | Open/close/Escape, focus restoration, page navigation, performance |
| Archive empty/unavailable | Source branches reviewed | Not separately checked | Not independently forced in production | Loading/empty/error differentiation, Retry, retained filters |
| Gazette comparison states | Source branches reviewed | PDF reader PASS | Not all states forced with fixtures | Consistent/partial/review/not-compared visual and speech announcements |

## Additional checks and limitations

| Check | Status | Explanation |
|---|---|---|
| Better Design app review rules | Completed via second account | Full-app coverage instructions retrieved |
| Hierarchy, spacing, typography, color, accessibility, search, navigation, data-states principles | Retrieved | Used as review criteria; not equivalent to measured results |
| Feature-map schema | Completed via second account | New schema-valid 3-route map generated and read successfully |
| Comprehension tests | Previously run; repeated principles loaded | Heuristic textual review, not a real user study |
| Rendered DOM spacing at 1440 / 1728 / 390 / 320 | Not completed | Inspect-spacing returned a capture-script requirement; no browser terminal/capture session was available to execute the signed DOM script and submit measurements |
| Better Design five first-visit walks | Not completed | Tool's own instructions require a real browser for every step; Browser Use did not run and TinyFish had insufficient balance |
| Manual keyboard task and Escape/focus return | Not completed | No interactive browser session |
| Screen reader / assistive technology | Not completed | No assistive technology session |
| WCAG contrast and non-text contrast ratios | Not measured | Computed rendered colors/backgrounds were not captured |
| Mobile tap-target geometry | Not measured | Requires live DOM geometry |
| Lighthouse / Core Web Vitals | Pending / not evidenced | Do not claim results until an audit result is returned |
| Semgrep independent scan | Not available | The linked organization is not eligible for project/scan actions on its current plan; only account identification and discovery are allowed |
| Official Gazette portal current total | Not refreshed | Dynamic portal timed out in Browserless; old 12,015 / 1,202 boundary remains historical |
| Vercel current main | Not deployed | Ignored Build Step cancels current main deploys; live alias remains on older READY deployment |

## Design principles applied

The existing design is the system: calm institutional palette, current type and spacing tokens, restrained surfaces, source-led hierarchy and accessible focus. Better Design principles applied to the audit:

1. Make the research task and source authority the first visual read; de-emphasize secondary controls rather than decorating them.
2. Use consistent spacing groups; keep dense record metadata readable and aligned.
3. Keep three leading type roles per view where practical; use clear line lengths and readable labels.
4. Reserve the action color for genuine actions and selected/focus states; measure text contrast against its actual surface.
5. Keep search and refinements as one system, show removable active filters, preserve them in URL state and keep a filtered-empty state recoverable.
6. Distinguish loading, empty, error, overflow and loaded states. Never present an unavailable database as a zero-result archive.
7. Preserve focus, keyboard access, non-colour status cues and the existing dark/light theme.

## Ordered next work

1. Execute real browser walkthrough and DOM captures at 1440, 1728, 390 and 320px, including each major panel/state.
2. Apply the two serious source fixes in small batches and re-run build, lint, tests and structural review.
3. Apply the two minor copy improvements and repeat comprehension checks.
4. Complete keyboard, screen-reader, contrast and touch-target acceptance.
5. Receive mobile/desktop Lighthouse results and profile the PDF reader with a representative large document.
6. Refresh tracker and feature map with measurements and evidence; do not close GD-006/007, GD-202/203/206, GD-401–405 or GD-503/504 until the matching checks pass.

## Audit conclusion

The product has a solid source-led research structure and correct provenance emphasis. The archive filter disclosure and repeated hover underline patterns need correction or first-visit evidence. The audit is comprehensive at the repository/source and live-route level, but visual geometry, interactive browser task completion, screen-reader behavior, contrast and performance acceptance remain unverified. No UI code was changed during this audit.

## Expanded Better Design checks — 30 December 2026

Primary account tool limits were worked around using the connected second Better Design account. This expanded the source review with independent hierarchy, spacing, typography, color, accessibility, search, navigation and data-state principles, screen-level comprehension and first-visit task script generation.

### Additional comprehension findings (tool read source text, not rendered text)

- Homepage: 372 words counted, heuristic explanation time about 132 seconds; four visible form fields; serious findings for long sentences, excessive introductory copy and search setup crowding the main task; minor “metadata” terminology and an overly styled saved-record block.
- Archive: 205 words, heuristic explanation time about 91 seconds; five filter fields, seven actions counted, serious findings for long copy, too many simultaneous actions/filters and a crowded result-row action hierarchy; minor “metadata” terminology. The six filter fields are in a collapsed disclosure; actual first-screen field visibility must be verified in a browser.
- Gazette detail: 157 words, heuristic explanation time about 57 seconds; serious icon-only action finding; minor “metadata” terminology. Source review shows the main Copy citation button already has visible text. The potential icon-only finding is therefore likely the dynamic related-record link whose accessible name is generated from the relationship type; the rendered target must be identified before changing it.
- These comprehension findings are source-text heuristics. They are not real visitor timing or visual measurement, and the checker accidentally included some Svelte source fragments in the homepage sentence count. Treat the visible-copy and field-count figures as provisional, not as measured screen geometry.

### First-visit walkthrough readiness

Better Design successfully generated five task-walk scripts: hurry, doubt, small-screen, literal and breaker. Its own instructions require those steps to be executed in a real browser, with saved screenshots and actual observations. They were not executed because TinyFish could not start (wallet below zero) and Browser Use did not supply an interactive session. The scripts are not evidence of successful or failed user journeys.

### Design-system direction

Better Design confirms this is an existing screen set: retain its own design. It returned no catalog matches and expressly advises against imposing a catalog system. Keep `DESIGN.md`, `src/app.css`, the institutional palette, type, radius and spacing tokens. Apply principles to the existing design, not a wholesale restyle.

### Full rendered checks still missing

- `inspect-spacing` returned capture scripts but no measured states. Do not claim a geometry score.
- Required states at 1440, 1728, 390 and 320px were not captured and submitted.
- WCAG text and non-text contrast ratios, tap target dimensions and focus-ring geometry remain unmeasured.
- First-visit scripts remain unrun; route, filter, pagination, back/forward, PDF dialog, Escape and focus restoration remain unverified.
- No interactive UI edits were made in this audit pass.

## Live browser QA — 30 December 2026 (TinyFish second account)

A read-only live browser session completed 39 steps against the production alias. The run inspected the homepage, live search results, indexed archive, two Gazette detail records and the in-app PDF reader. This is real interaction evidence, distinct from the earlier source-only review. The browser ran at approximately 1280px desktop width; it could not set 390px or 320px viewport widths.

### Confirmed successful checks

- Homepage hero hierarchy, main navigation, theme control, search input, refine disclosure, reset and official portal link.
- Refine disclosure reveals Department, Classification and Gazette date filters; controls observed at 48px height.
- Live search query is represented in URL parameters and survives reload.
- Sort changed newest to oldest, updated URL and reordered results.
- Pagination advanced to page 2 and updated URL.
- Gazette detail breadcrumb, four-field metadata grid, official PDF links and citation action.
- Copy citation displayed an `aria-live="polite"` success message without navigation.
- Detail and related-record empty-state messaging rendered.
- PDF reader dialog opens with `aria-modal="true"`, an accessible title, navigation and zoom controls.
- Normal navigation showed no visible console errors.
- Archive desktop page had no visible clipping or horizontal overflow in the tested state.
- Skip link and a logical keyboard tab sequence were observed.

### New live-browser defects requiring investigation

#### LIVE-UI-01 — PDF reader content remains blank

- **Severity:** High (browser-observed)
- **Route:** Gazette detail → “Read & search PDF”
- **Observed:** PDF reader opens and exposes metadata, page controls and zoom controls, but the document canvas area remains blank and shows a placeholder graphic instead of the PDF page.
- **Source review:** `GazettePdfViewer.svelte` uses PDF.js `getDocument({ url: proxyUrl, rangeChunkSize: 65536 })`, awaits `task.promise`, mounts a canvas, then calls `renderPage()`. Errors are caught and assigned to the reader error state. The live result does not yet identify whether the failure is the proxy response, worker loading, PDF.js page render or an environment-specific rendering issue.
- **Next diagnostic:** inspect browser network response for `proxyUrl`, PDF content-type/status/range headers, worker URL and canvas render errors using a second instrumented browser run. Do not change PDF dependencies or proxy behavior before evidence.

#### LIVE-UI-02 — Escape from PDF reader led to a 500 page

- **Severity:** Critical (browser-observed; root cause unconfirmed)
- **Route:** Gazette detail → PDF reader → Escape
- **Observed:** Pressing Escape, which should call `onClose()`, resulted in a visible 500 Internal Server Error page.
- **Source review:** `handleDialogKeydown` calls `event.preventDefault(); onClose(); return;` for Escape. The 500 may be a route transition/exception or browser-run issue; the source handler itself does not show a server request.
- **Next diagnostic:** reproduce Escape and separately click the “Close document viewer” button; capture URL, response and console/network errors. Check focus restoration only after a clean close is established.
- **Do not assume** the handler is the root cause from this single observed run.

#### LIVE-UI-03 — Back navigation did not visibly return from detail

- **Severity:** Medium (suspected)
- **Observed:** Alt+ArrowLeft did not visibly change the detail page. Browser forward was not tested.
- **Next diagnostic:** use browser-native Back and inspect history entries after archive → detail; distinguish no history entry from an app router issue.

### Additional unconfirmed risks

- No 390px or 320px viewport could be selected. Header has several `shrink-0` elements and no hamburger menu; 320px horizontal overflow is a risk, not a confirmed defect.
- Focus ring visibility was not confirmed from DOM inspection. Keyboard order was logical, but the full end-to-end keyboard task was not completed.
- Filter disclosure was tested, but selecting a department/classification and submitting a filtered query was not completed.
- Close button, browser Forward and focus restoration were not tested because Escape produced the 500 page first.
- A title containing `1976-1`980` appears to be an upstream/source-data typo, not a rendering defect.

### Updated acceptance status

- GD-006 responsive/accessibility: still Needs Verification (desktop interaction evidence improved; narrow widths and assistive technology not tested).
- GD-007 URL filters/pagination/back-forward: partial pass for query/sort/pagination/reload; Back/Forward and selected department/classification remain unverified.
- GD-202/203 PDF viewer: Not Accepted pending blank canvas and Escape/500 investigation.
- GD-206 browser-side PDF metadata comparison: In Progress; viewer render issue blocks acceptance.
- GD-503 accessibility: Not Accepted; keyboard sequence observed but focus visibility, screen-reader and full keyboard flow incomplete.
- GD-504 performance: Pending; Lighthouse mobile audit started but its scorecard remains pending. No scores are reported.

### Evidence / limits

- Browser run: `https://agent.tinyfish.ai/runs/aa003a53-3d8b-43c8-bfbb-ffa9a9299255`
- Browser result is a 39-step read-only run on the second TinyFish account.
- Mobile screenshots and DOM measurements at 390px/320px were not available.
- No UI source code was changed. The audit remains open; do not start styling fixes until the PDF reader and responsive evidence are complete.

## Reconciliation of PDF reader browser findings and deployment drift — 30 December 2026

Two additional targeted live browser runs resolved the route ambiguity in the initial report.

### Correct route-specific result

- The Gazette detail route `/gazette/:id` does **not** expose the in-app PDF reader. It only exposes external official PDF links, listing link and citation copy. The targeted detail-route run therefore found no modal, PDF proxy request, PDF.js worker or canvas. Escape/close tests are not applicable on that route.
- The live search results route `/?SearchTerm=land&...` **does** expose the “Read & search PDF” action. A separate targeted run opened its modal successfully and reproduced the blank PDF page.
- On that live search modal, both **Escape** and the visible **Close document viewer** button independently caused the entire page to be replaced by a visible **500 / Internal Error** screen at the same URL. This was reproduced twice, so the close failure is now a confirmed browser-observed critical defect on the live search route. Focus restoration could not be evaluated because the page was destroyed.
- The live search modal showed page count 1 of 1, a blank page placeholder, and a metadata comparison status. The browser tool could not inspect the proxy request headers or worker network response; root cause remains unknown.
- The live search modal also displayed “Run OCR on first page”. This conflicts with the repository's explicit OCR-out-of-scope policy and the current main source: current `GazettePdfViewer.svelte` contains no OCR execution implementation or “Run OCR” action (only explanatory copy stating scanned-page OCR is not supported). This is further evidence that the live alias is serving older code.

### Deployment drift warning

The Vercel production deployment query returned the latest main deployment as **CANCELED**, commit `ed61611db9d359655d1073bc0158bed23f6e84c2`, due to the configured Ignored Build Step. The live alias audited above is therefore not proven to represent the current `main` source. The live browser findings describe the currently served alias only; they must not be represented as current-main source behavior. No deployment settings were changed.

### Corrected issue severity / acceptance

- LIVE-UI-01: blank PDF page in the live search reader — High, confirmed on the current live alias.
- LIVE-UI-02: Escape and Close button each cause a 500 / Internal Error page in the live search reader — Critical, reproduced twice.
- LIVE-UI-03: back navigation from detail remains a suspicion; no further reproduction was done.
- Detail route reader absence is expected based on the current source architecture; not a defect.
- OCR action visible on the live alias is a deployment-drift / policy-conformance warning; current main source has no OCR execution action.
- Current-main UI acceptance cannot be inferred from the live alias until a current-main production/preview deployment is available and tested.

### What remains unverified

- PDF proxy status, content type, range headers and PDF.js worker network response.
- Why close triggers 500 (component teardown/focus restoration, framework runtime or deployment mismatch); no root cause is claimed.
- Actual 390px / 320px viewport geometry, keyboard-only full flow, forward navigation, focus restoration, screen-reader output and contrast.
- Lighthouse audit is pending; no score is claimed.

## Current-main production deployment and post-deploy smoke test — 30 December 2026

### Deployment authorization and result

The user explicitly approved a production deployment for continued UI work. The Vercel project-level Ignored Build Step was cleared (`commandForIgnoringBuildStep: null`) because it had been canceling main deployments. No other project settings were changed.

- Deployed commit: `9bb800881da7c26a8ba7336d711950868397bb6e` (PR #123 merge).
- GitHub main CI: run #804 passed.
- Vercel deployment: `dpl_5JK4gEUf9vwHhmLPazwK2PtiygQu`.
- State: **READY**.
- Production alias assigned: `https://gazette-desk.vercel.app`.
- Deployment URL: `https://gazette-desk-cgvszajww-leenusdarnals-projects.vercel.app`.
- Build: `npm run build` succeeded; Vercel reported “Deployment completed”.
- Vercel runtime error aggregation (15-minute post-deploy window): no runtime errors found. Runtime log query returned no records.

### Current-main live verification

- `/archive` and live search route returned rendered content through Browserless.
- Archive shows record links and original PDF links; live search results show “Read & search PDF”, Save, and “Open PDF in app”.
- Browserless homepage request hit its own HTTP 429 rate limit; this is a test-tool limit, not a verified application error.
- TinyFish second-account smoke test on the newly deployed production alias completed. Dialog opened successfully for Gazette No. 339 (PDF URL `339_20260812.pdf`), but PDF page canvas remained blank.
- The visible Close document viewer button still caused a 500 / Internal Error screen, destroying the search results. This is confirmed on current main production, not merely the previously stale deployment.
- No OCR execution button was present; explanatory copy says scanned-page OCR is not supported.
- The metadata comparison message indicated insufficient readable header text. This PDF contains a scanned image XObject; that is a plausible explanation for unavailable text comparison, but not for the blank rendered page.

### Remaining diagnosis

- PDF proxy response was independently fetched through Vercel and returned HTTP 200 with a valid `%PDF-1.4` signature and `application/pdf` body. Therefore the failure is not simply a missing official file or a failed proxy GET.
- Runtime error aggregation found no server-side error cluster in the post-deploy window. The 500 screen may be a client-side application error or an unobserved server request; root cause is not yet established.
- Next diagnostic must inspect PDF.js worker loading, page render/canvas dimensions, browser console, and component teardown/unhandled promise behavior. Test a second known text-based PDF to separate scan-specific behavior from general rendering.
- Do not claim the close defect is fixed; it remains critical.
- Do not make additional production changes without the user's explicit approval. Any UI fixes should be developed on a branch, pass CI, and be reviewed on a preview first.

### Current UI gate

- Deployment: **READY / current main**.
- PDF rendering: **FAIL**.
- Close viewer: **FAIL / critical**.
- Responsive 390px/320px geometry: **not measured**.
- Full keyboard, screen-reader, contrast and Lighthouse acceptance: **pending**.

## Follow-up PDF viewer smoke tests and fix PR — 30 December 2026

### Second document comparison on current-main production

A second current-main production smoke test used Gazette No. 384 (27 Nov 2026; official source `384_20261127.pdf`):

- PDF viewer opened and rendered the actual scanned Gazette page, including text and the State emblem.
- Browser-side metadata comparison completed and flagged a potential date discrepancy: PDF heading/footer 10 Aug 2026 vs portal listing 27 Nov 2026. The UI correctly advises manual verification and says the comparison does not determine legal effect.
- Close document viewer again crashed the whole SvelteKit page with 500 Internal Error; all search results and controls disappeared.
- A focused DOM run confirmed the opener existed before opening and was removed with the entire DOM after the crash. DevTools console and stack trace were inaccessible to the browser agent.

This narrows PDF rendering: Gazette 384 renders correctly; Gazette 339 remains blank. The blank canvas is document-specific or dependent on that source PDF, not a universal PDF.js failure.

### Runtime and proxy evidence

- The official PDF proxy for Gazette 339 returned HTTP 200 with `%PDF-1.4` signature and `application/pdf` body.
- Vercel runtime error aggregation and production runtime logs showed no errors in the queried 15-minute post-deployment window. The visible 500 may be a client-side Svelte error boundary; exact exception remains unknown.
- No OCR execution control is present in current-main production.

### Critical close-lifecycle fix in review

PR #124: https://github.com/leenusdarnal/sikkim-gazette-research-desk/pull/124

- Adds idempotent PDF.js resource disposal: cancel/settle active render before destroying document; contain expected cancellation/destruction promise rejections.
- Routes Escape, close button and backdrop dismissal through one async close function.
- Restores focus after the dialog is removed and ignores late load/render errors after closing starts.
- Adds four lifecycle regression tests.
- CI run #807 passed all five gates: install, check (0 errors/0 warnings), lint, tests and build.
- PR #124 remains open. It has not been merged or deployed to production.

### Preview deployment attempt

Two preview deployment attempts for PR #124 failed before build with Vercel `BUILD_FAILED: Resource provisioning failed`. No preview became available. Production remains on the approved current-main deployment `dpl_5JK4gEUf9vwHhmLPazwK2PtiygQu` and has not been updated with PR #124.

### Deployment approval boundary

The user approved the current-main production deployment on 30 Dec 2026. That deployment is READY and live. Do not merge/deploy PR #124 to production, promote, or alter deployment settings for another production release without the user's explicit approval for that release.

## Post-merge status — 30 December 2026

- PR #124 merged as `a6f53b134eec957cafab2634d60128b60cfa8a1a`; main CI #810 passed all five gates.
- The PDF viewer close lifecycle fix is now in current `main`: active PDF.js render is cancelled/settled before document destruction; teardown rejections are contained; Escape, close button and backdrop share one close path; focus restoration occurs after dialog removal.
- The fix is **not deployed to production**. Vercel preview/staging attempts failed before build with `Resource provisioning failed`. Production remains on approved READY baseline `9bb800881da7c26a8ba7336d711950868397bb6e`.
- The production Ignored Build Step is set to `exit 0` so Git-triggered deployments are skipped by default. A specific user approval is required before the next production deployment.
- The browser-observed close crash remains a release blocker until the merged fix is deployed with approval and re-tested. Gazette 384 renders; Gazette 339 was blank on the baseline and still needs document-specific diagnosis.
- The audit is not complete: responsive 390/320 measurements, full keyboard/screen-reader/contrast acceptance, Lighthouse, and post-fix live close/focus verification remain open.

## Production UI audit refresh — 30 December 2026

### Deployment baseline
- Production is READY at `https://gazette-desk.vercel.app`.
- Deployed `main` commit: `4a35e59accba22811ebb1a7c738b5ba2f6b5bf89`.
- GitHub main CI run #812 passed.
- The deployment includes PR #124's PDF.js lifecycle fix. This is the first post-deployment audit of that revision.

### Screens and routes
- `/` — live official portal search, saved Gazettes and recent searches.
- `/archive` — indexed metadata search, optional filters/sort, result list and pagination.
- `/gazette/:id` — Gazette detail, official source documents, citation and evidenced relationships.
- In-app PDF reader dialog — reachable from live search result cards; not a separate route.
- Feature map now explicitly includes the PDF research reader flow.

### Verified observations
- Homepage visible text and navigation rendered; clear purpose and prominent search. Better Design comprehension check passed after evaluating visible copy separately from component source. One minor heuristic finding: about 25 seconds to explain vs 15-second target.
- Indexed archive rendered 7,008 records, 20 per page, 351 pages. Gazette No. 384 appeared as first result. Archive page content and direct detail route were visible.
- Direct Gazette detail for record `9916702c-060c-4195-ba42-f4ea542f0430` rendered title, detail fields, official source documents, related records and clearly named actions to open the PDF and copy a citation.
- Search API `/api/gazettes?...SearchTerm=water...` returned HTTP 200 and records, including Gazette No. 384. This contradicts the earlier TinyFish run's transient “search unavailable” observation; that earlier run is not evidence of a persistent search outage.
- PDF proxy for Gazette No. 384 returned HTTP 502 with `Could not connect to the official Gazette PDF server` at audit time. This is an upstream connectivity/source availability blocker, not evidence of the lifecycle fix failing.
- The TinyFish close regression run could not open the in-app viewer because its live search path returned a transient no-results/portal-unavailable state. It found no reader action on detail/archive routes, where the reader is not implemented as a route. Therefore the close fix remains **not verified in production**; do not call it passed or failed from that run.
- Screenshots captured at Browserless desktop (1350x940) and mobile (412x823 CSS viewport, full-page image). These are visual references, not geometry measurements.
- Browserless reached HTTP 429 on one route-map and detail-page call. The detail route was subsequently retrieved successfully using the second Browserless account.

### Better Design source review
- Screen-structure review: homepage **PASS**; PDF reader **PASS**.
- Archive source review reported two findings: collapsible optional filters and underline-on-hover links. Filters are intentionally optional and use native `details/summary`; retain as a usability choice unless discoverability testing shows a problem. Archive title links and related-record links use `hover:underline`; replace with existing row/link colour hover while preserving visible focus in a future visual polish pass.
- Detail source review reported underline-on-hover on related-record links. Same low-risk polish candidate.
- Visible-copy comprehension:
  - Home: pass, one minor (25-second explanation heuristic).
  - Archive: pass, two minor (internal term “metadata”; 25-second explanation heuristic).
  - Detail: pass, two minor (internal term “metadata”; 65-word / 30-second explanation heuristic).
  - PDF reader: revise, one serious (seven visible actions compete), four minor (metadata term, OCR acronym, 77 words, “Next” label lacks destination context). The reader's controls are operationally distinct; action count is a heuristic. Consider grouping navigation/zoom as toolbars and using “Next page”, but don't remove required controls.
- Initial source-code-based copy checks falsely counted script code as visible words and raised a critical icon-only-control flag on the detail page. A subsequent visible-copy-only check did not reproduce the critical flag. Excluded from confirmed findings.
- No independent visual design system was selected: Better Design confirmed this is an existing screen and advised preserving its own tokens, typography and identity. No catalog system or dependencies should be added.

### Accessibility and responsive verification
- Existing automated regression contracts from PR #100 remain in place.
- Current page text exposes skip navigation, named navigation landmarks, labelled search, buttons and result links.
- The PDF reader uses a labelled modal dialog, named controls and a close button with an accessible name in source.
- Actual 320px geometry, 390px geometry, target hit areas, contrast ratios, keyboard-only full flow, screen-reader output, zoom/reflow and reduced-motion rendering were not measured.
- No WCAG 2.2 AA conformance claim is made.

### Performance
- Mobile and desktop Lighthouse audits were started and are pending in Browserless inline widgets. No category score or Core Web Vital is claimed. Do not repeat or poll these runs; use existing audit references if result widgets complete.

### Prioritised findings
1. **High / external dependency:** official PDF proxy returned HTTP 502 for Gazette 384. Retry/source availability and user-facing recovery need verification.
2. **High / unverified regression:** post-merge PDF reader close lifecycle has not been re-tested because the live browser run could not reach the dialog.
3. **Moderate / UI polish:** group PDF reader controls by purpose and consider renaming “Next” to “Next page”; retain all essential controls.
4. **Low / UI polish:** replace underline-only hover treatment on archive and related-record links with consistent accent/row hover while keeping focus rings.
5. **Low / UX:** define and measure 320px/390px breakpoints, touch targets, contrast and keyboard/screen-reader behavior.

### Checks not completed
- In-app PDF open/close/Escape/focus restoration: blocked by transient live portal no-results state; no pass/fail.
- PDF render on production alias: blocked by PDF proxy 502 at the time checked.
- 320px and 390px geometry/spacing capture: not run; Browserless screenshot alone is not a DOM measurement.
- Contrast ratios and exact target sizes: not measured.
- Full keyboard-only and screen-reader walk: not completed.
- Lighthouse mobile/desktop: pending; no scores available.
- Full five-walk first-visit rank pass: brief generated, walks not all executed/ranked.

### Audit disposition
Homepage, archive and detail route are available. The PDF reader close fix remains unverified; official PDF access was unavailable at the time of proxy check. Keep release acceptance open. No production data, ingestion state or secrets were changed.

## Production UI walkthrough — 30 December 2026 (TinyFish second account)

Read-only production walkthrough covered `/`, `/archive`, `/gazette/9916702c-060c-4195-ba42-f4ea542f0430` and the same-origin PDF proxy. It exercised live search vs indexed archive, a valid education query, detail/citation actions, PDF rendering and pagination. The official PDF rendered successfully in this walkthrough; this supersedes the earlier transient 502 observation for that sample only, not all PDFs.

### Findings and dispositions
1. **Medium — stale results after validation failure:** invalid date returned an error while previous results remained visible. PR #131 clears stale results on any failed request.
2. **Low — misleading validation copy:** HTTP 400 date/filter validation was described as an official source outage. PR #131 gives validation errors a distinct heading and corrective guidance.
3. **Medium — inconsistent homepage nav label:** homepage called the home anchor “Search archive”, while other pages called it “Live search”. PR #131 standardizes to “Live search”.
4. **Medium — live/indexed ambiguity:** homepage search card said “ARCHIVE SEARCH” despite querying the live official portal; results did not identify the source. PR #131 labels the card and result set “LIVE OFFICIAL PORTAL” and keeps “Indexed archive” separate.
5. **Low — recent-search placeholder leakage:** unset department/classification sentinels appeared in labels. PR #131 recomputes labels from active query parameters and omits unset filters.
6. **Low — ambiguous timestamps:** raw locale strings with seconds differed from listed-date format. PR #131 uses explicit day/month/year and hour/minute formatting.
7. **Low — page-one Previous link:** although it had aria-disabled/tabindex handling, it remained an anchor to the current page. PR #131 renders pagination boundaries as non-interactive text.
8. **Low — source title defects:** source titles include original casing/typos. Intentionally **not normalized**; these are source metadata and must not be silently rewritten. The official PDF remains authoritative. This is a data-quality annotation opportunity, not a UI display correction.
9. **Low — detail page could not save:** PR #131 adds a Save Gazette action using the existing sanitized, local-only bookmark store.
10. **Low — duplicate PDF actions:** PR #131 keeps one primary source action and suppresses an identical primary relationship link; distinct additional source documents remain available.
11. **Low — native PDF navigation:** PR #131 labels official PDF links as opening in a new tab, preserving the Gazette Desk page for return navigation.
12. **Low — singular count grammar:** PR #131 fixes “1 records” to “1 record”.

### Verified working in the walkthrough
- Live portal search and indexed archive are distinct backends; “education” returned 10 live results and 337 indexed archive results.
- Detail page citation action copied and announced success.
- Official PDF proxy rendered the sample Gazette 384 PDF.
- Archive filters and sort controls worked; query chip was removable.
- Archive/detail breadcrumbs and navigation returned to the expected routes.
- Footer states Gazette Desk is independent and not an official Government of Sikkim website.

### Mobile/accessibility/performance limitations
- The TinyFish session did not provide a true viewport resize or device emulation; no claim of mobile visual acceptance is made from that run.
- Existing automated accessibility contracts remain; PR #131 adds regression tests for the observed UI issues. Full keyboard-only and screen-reader acceptance still needs a dedicated test.
- Lighthouse audits previously started against the production homepage are still pending in their existing widgets; no scores are claimed.
- Better Design source structure review was PASS for homepage, archive and detail on the previous baseline; re-review the PR #131 source after its final code changes.

### Audit conclusion
The audit exposed multiple source-mode and error-state clarity defects beyond the initial visual polish list. PR #131 implements the corrections. Keep final UI acceptance open until CI, narrow viewport, keyboard/screen-reader and Lighthouse evidence are available on the final preview/deployment. Do not normalize source titles or claim WCAG conformance.
