# Known Failures and Engineering Lessons

> A small, evidence-backed memory of recurring or high-impact failures in Gazette Desk. It complements the ForgeKit `debug-and-verify` skill; it is not a CI execution log or issue tracker.

## Before work

1. Scan the lesson titles before changing code, tests, configuration or operational documentation.
2. Read only lessons relevant to the files, workflow or symptoms involved.
3. Verify that each lesson still matches the current implementation and CI workflow; treat it as a prompt to check, not permission to skip diagnosis or tests.

After fixing a meaningful failure, search for an existing lesson. Update it when the prevention guidance applies; add a new entry only when the cause and fix are supported by evidence.

## Verified lessons

### Run the Prettier gate after editing Svelte component markup or copy

- **Status:** active
- **Scope / trigger:** Changes to Svelte templates, especially multi-line text nodes, conditional branches or markup around removed features.
- **Observed:** On 29 December 2026, PR #113 CI runs #52515755064 and #52515970254 both passed `npm ci` and `npm run check`, then failed at `npm run lint`. The Prettier check identified `src/lib/components/GazettePdfViewer.svelte`; tests and build were skipped.
- **Root cause:** The revised multi-line status copy in the PDF viewer's `not-compared` branch did not match Prettier's Svelte formatting. The general Svelte/type check does not execute the Prettier gate, so it could not detect this failure.
- **Prevention:** After editing Svelte markup or user-facing text, run `npm run lint` (or `npx prettier --write <changed-file>` followed by `npm run lint`) in addition to `npm run check`. Do not assume a passing Svelte check proves formatting is clean.
- **Verification:** The status copy was shortened and reflowed in PR #113. CI run #52516900873, head commit `946cd230636837c804322a0d98e994599d1511e8`, passed `npm run check`, `npm run lint`, `npm test` and `npm run build`.
- **Reviewed:** 2026-12-29

## Entry quality standard

Every active lesson should answer:

1. **When does it apply?** State a concrete trigger or scope.
2. **What happened?** Identify a pull request, commit, test or workflow when available.
3. **Why did it happen?** State the established cause; use `unknown` if it is not established.
4. **What prevents recurrence?** Give a specific action.
5. **How was it verified?** Name the check and report its actual result.

Do not add routine typos, speculative diagnoses, transient third-party outages, raw logs or general advice already covered by a canonical guide. Never store credentials, secrets, private data or copied large stack traces.

## Lifecycle

- **Active:** Evidence supports the cause and prevention.
- **Review-needed:** The cause, fix or applicability is uncertain or may have changed.
- **Superseded:** A newer verified lesson replaces it; identify the replacement and reason.

Recheck a lesson when its workflow, tool, dependency, architecture or policy changes. Update existing entries instead of creating duplicates. Retire obsolete operational detail instead of keeping a growing incident diary.

This file is engineering memory, not an execution log, tracker, roadmap or substitute for tests. It does not authorize destructive actions, dependency changes, deployments or permission changes.


### Serialize PDF.js canvas rendering before reuse

- **Status:** active
- **Scope / trigger:** PDF viewer page navigation, zoom, resize, retry and teardown when a previous PDF.js render may still be active.
- **Observed:** On 30 December 2026, production browser QA on Gazette No. 384 reproduced a first-open canvas-in-use failure. A subsequent retry rendered the PDF; close and Escape dismissal preserved the underlying detail page.
- **Root cause:** The viewer called `renderTask.cancel()` but did not await the render promise settling before another render reused the same canvas. PDF.js rejects concurrent render operations targeting the same canvas. Existing retry behavior also navigated to the PDF proxy rather than restarting the embedded render.
- **Fix:** PR #140 (`49ba47a6322b46a8ae7bc738a52fee55bed00028`) added a cancel-and-settle helper, serialized replacement renders, stale request guards, page cleanup and a real in-app retry button.
- **Prevention:** Any page/zoom/resize/retry render must await cancellation/settlement of the active render before reusing the canvas. Keep stale request guards and exercise first-open, rapid resize/page/zoom, retry, close and Escape paths. Do not treat a later retry success as proof that first-open rendering is healthy.
- **Verification:** PR CI #934 and main CI #935 passed all five gates. Post-deployment Gazette No. 384 QA confirmed first-open rendering, zoom, metadata comparison, close and Escape. Mobile geometry remains unverified because the browser session reported desktop viewport dimensions.
- **Reviewed:** 2026-12-30
