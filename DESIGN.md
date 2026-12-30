# Sikkim Gazette Research Desk — Design Specification

**Status:** Draft baseline derived from the current implementation; not yet an owner-approved redesign brief  
**Last reviewed:** 29 December 2026  
**Applies to:** Home search, indexed archive, Gazette details, shared navigation and the in-app PDF reader  
**Canonical design source:** This file  
**Operating instructions:** `AGENTS.md`

This specification applies ForgeKit's design method to the Gazette Desk. It records the existing product direction and verifiable interface conventions; it does not prescribe a wholesale redesign or copy ForgeKit's own website. Where a decision is marked **Inferred**, **Assumed** or **Unknown**, validate it before treating it as an approved product requirement.

## 1. Product experience

### Primary user outcome

A person researching a Sikkim Government Gazette should be able to find a record, understand its listing metadata and provenance, open the original official PDF, compare visible source evidence and create an accurate citation.

### Dominant surface intent

The product combines two intents:

- **Operate:** search, filter, browse, navigate records and recover from unavailable results.
- **Read:** inspect Gazette details, read the official PDF and understand source evidence.

The PDF-reading experience should give the document priority; application chrome and controls should remain available without competing with the source.

### Experience direction

**Inferred direction:** calm, precise, institutional and source-led. Use clear hierarchy and readable information density. Keep actions predictable, terminology direct and provenance visible. The product is an independent research interface, not an official Government of Sikkim website.

### Design principles

1. **Source integrity before visual polish.** Keep the official PDF clearly identified as the primary source and portal listing values as discovery metadata. Show potential discrepancies without silently changing either source.
2. **Make the next research action obvious.** Prioritize search, filtering, opening the record and reaching the official document or citation. Keep advanced controls discoverable without overwhelming the first view.
3. **Make dense information scannable.** Group related record facts, use meaningful headings and align metadata consistently. Do not turn the research desk into a decorative metrics dashboard.
4. **Use restrained, meaningful emphasis.** Preserve the existing semantic palette. Reserve strong emphasis for primary actions, focus and meaningful status; do not rely on colour alone.
5. **Keep the experience usable at every width.** Let content determine when layouts wrap, stack or scroll. Preserve readable document content, labelled controls and usable touch targets.

### Anti-goals

- Do not imitate ForgeKit's documentation-site aesthetic or introduce its brand styling.
- Do not imply that the Gazette Desk is an official government portal.
- Do not imply that the persistent archive indexes PDF text or OCR output.
- Do not hide source URLs, provenance or metadata discrepancies behind decorative UI.
- Do not add gradients, decorative metrics, excess cards, excessive shadows or oversized hero areas by habit.
- Do not remove useful actions or metadata solely to make a narrow screen look sparse.

## 2. Evidence and current design baseline

Use these labels when changing this specification:

- **Observed:** directly present in the inspected repository source.
- **Verified:** confirmed by an automated check or direct repeatable test.
- **Inferred:** a reasonable interpretation of existing implementation or product purpose.
- **Assumed:** a temporary design decision awaiting validation.
- **Unknown:** not established by the available evidence.

| Area | Current observation | Evidence and status |
|---|---|---|
| Semantic colour tokens | Light and dark values are defined as CSS custom properties. | **Observed:** `src/app.css`, inspected 29 December 2026 |
| Typography | Sans, serif and monospace font stacks are defined; the body uses the sans stack. | **Observed:** `src/app.css` |
| Page gutters | A responsive `--content-gutter` uses CSS `clamp()`. | **Observed:** `src/app.css` |
| Focus | Interactive elements receive a visible accent outline on `:focus-visible`. | **Observed:** `src/app.css` |
| Reduced motion | A `prefers-reduced-motion` rule reduces transition and animation duration. | **Observed:** `src/app.css` |
| Archive controls | Search/filter controls have visible labels; advanced filters are grouped in a disclosure. | **Observed in the 3 December 2026 source audit:** `.better-design/app-review.md`; recheck current route before changing |
| Detail page | Gazette facts and source-document actions are grouped into labelled sections. | **Observed:** `src/routes/gazette/[id]/+page.svelte` |
| Responsive and assistive-technology acceptance | Prior audit lists viewport, keyboard and screen-reader checks that still need direct execution. | **Unknown / needs verification:** `.better-design/app-review.md` |

The `.better-design/app-review.md` file is a dated audit record, not a substitute for current rendered-browser review or this design specification.

## 3. Tokens and typography

The values below are **observed implementation values**, not a newly approved brand palette. Reuse the semantic variables rather than duplicating raw colours in components.

### Semantic colour tokens

| Role | Light theme | Dark theme |
|---|---|---|
| Page canvas (`--page`) | `#f7f8fb` | `#0c1220` |
| Main surface (`--surface`) | `#ffffff` | `#131d2e` |
| Soft surface (`--surface-soft`) | `#f0f2f8` | `#1d2a40` |
| Primary text (`--ink`) | `#172033` | `#f1f5fc` |
| Secondary text (`--ink-secondary`) | `#536078` | `#b7c3d7` |
| Muted text (`--ink-muted`) | `#667085` | `#9aa8bf` |
| Border (`--line`) | `#e1e6ef` | `#2a3951` |
| Strong border (`--line-strong`) | `#cfd7e5` | `#3b4c66` |
| Action (`--accent`) | `#4f46e5` | `#a5a4ff` |
| Action text (`--accent-contrast`) | `#ffffff` | `#17172c` |
| Action hover (`--accent-hover`) | `#4338ca` | `#c0bfff` |
| Soft action (`--accent-soft`) | `#eef0ff` | `#26284b` |

### Typography

| Role | Existing implementation | Status |
|---|---|---|
| UI and body | `--font-sans`: system UI sans-serif stack | **Observed; used by body** |
| Serif | `--font-serif`: Georgia / Times New Roman stack | **Observed; usage across routes not audited** |
| Monospace | `--font-mono`: UI monospace stack | **Observed; usage across routes not audited** |

Do not introduce a new font, font download or typography scale without a demonstrated need. Preserve readable line-height, semantic heading order and meaningful numeric alignment. Exact shared type-size roles remain **Unknown** and should be extracted from actual repeated components before being standardized.

### Layout and surface tokens

- `--content-gutter` is currently `clamp(1rem, 3vw, 3rem)` (**Observed**).
- `--shadow-card` exists for light and dark themes (**Observed**); use shadows only when they clarify hierarchy.
- The document has a 320px minimum width (**Observed**). Avoid introducing horizontal page overflow at supported narrow widths.
- Do not add duplicate token aliases that do not express a distinct semantic role.

## 4. Layout and responsive behavior

Use the actual content and interaction needs to determine wrapping, stacking and scrolling. Tailwind responsive variants are present in route markup, but a single authoritative breakpoint contract has not yet been verified.

The previous source audit identified 390px, 768px, 1440px and 1728px as useful review widths. Treat these as **review targets**, not as approved breakpoint values.

For UI changes affecting shared navigation, archive search, Gazette details or the PDF reader:

- preserve access to primary navigation and the current record context;
- keep search and active filters understandable when controls wrap or collapse;
- prevent long Gazette titles, department names and official URLs from breaking the page;
- keep document navigation and reading controls usable on touch screens;
- avoid making tables or metadata unreadable through excessive compression;
- verify both narrow and wide layouts with realistic record content.

## 5. Themes, interaction and accessibility

### Themes

**Observed:** the application defines light tokens on `:root` and dark tokens on `:root.dark`, with matching `color-scheme` values. The actual theme-selection and persistence behavior must be checked in the current UI before it is changed; this file does not assume a system-theme preference or a particular persistence mechanism.

When changing colours, update semantic token mappings rather than adding isolated hard-coded colours. Check text, borders, focus, selected states, inputs, PDF controls and status messages in each supported theme.

### Interaction contracts

- Prefer native links, buttons, inputs, selects and disclosure controls when they fit the task.
- Every control needs a meaningful accessible name; keep visible labels where they help users identify form fields.
- Keep keyboard focus visible. The current stylesheet uses a 3px accent outline with a 3px offset for `:focus-visible`; preserve or improve this behavior.
- Do not use colour alone for success, warning, error, selection or discrepancy states.
- Keep loading, empty, unavailable, error and success states distinct and explain the next useful action.
- Respect reduced-motion preferences; do not introduce essential information conveyed only through animation.
- Do not reduce touch targets below usable platform guidance. Verify actual rendered controls rather than assuming a class name proves usability.

### Content and trust

- Use “official PDF” and “official portal listing” precisely.
- Avoid language that suggests the indexed archive contains extracted PDF text.
- Keep dates, Gazette numbers and departments legible and consistently presented.
- Where listing metadata and PDF evidence differ, preserve both values and explain that the record needs review; do not imply legal effect.

## 6. Imagery and icons

The current design baseline does not establish a product-wide illustration style, icon library or asset-licensing policy. These remain **Unknown**. Do not introduce decorative imagery merely to fill empty space. Icons must support recognition, have accessible text when meaningful, and be hidden from assistive technology when purely decorative. Record asset source and licence before adopting third-party imagery.

## 7. Verification checklist

For material UI changes, select the checks relevant to the affected routes and record what was actually completed.

- [ ] Review the real user task, primary action, content priority and affected routes before implementation.
- [ ] Reuse existing tokens and components; inspect shared navigation and route-level conventions.
- [ ] Inspect realistic content at 390px, 768px, 1440px and 1728px, plus any width where the layout begins to fail.
- [ ] Check light and dark themes, including focus, borders, text, form controls and status states.
- [ ] Complete keyboard-only navigation, visible-focus and Escape/return behavior for applicable overlays and disclosures.
- [ ] Check accessible names, heading order, labels, status announcements and reading order.
- [ ] Check reduced-motion behavior where motion is present.
- [ ] Test empty, loading, unavailable, invalid-filter and long-content states where applicable.
- [ ] Walk through the research journey: search, filter, open a Gazette record, reach the official PDF and create a citation.
- [ ] Separate automated test results, manual browser observations and visual critique. A passing build or automated accessibility scan is not, by itself, design acceptance.

The 3 December 2026 Better Design audit records several checks as outstanding. Do not mark this checklist complete until the relevant rendered-browser and accessibility evidence has been collected.

## 8. Change history

| Date | Change | Evidence |
|---|---|---|
| 29 December 2026 | Draft baseline created while adopting ForgeKit's design method. | `src/app.css`, route source and `.better-design/app-review.md` |


## 6. UI consolidation pass — 30 December 2026

**Status:** implementation candidate; verify in rendered browsers before acceptance.

- The live-search error state keeps the user's filters and offers an explicit retry action.
- The PDF reader's narrow-screen content area is vertically scrollable with minimum space for both the page canvas and the local text-search panel; wide layouts retain the side-by-side reader.
- Global layout guardrails allow long Gazette titles and metadata to wrap instead of forcing horizontal overflow.
- A high-contrast preference receives stronger borders and focus outlines while retaining the semantic light/dark token system.
- Search and record actions retain their existing behavior and source-of-truth wording. No OCR, server-side PDF text storage, persistent page text or new dependency is introduced.

This section records implementation intent, not measured WCAG conformance or completed device QA.
