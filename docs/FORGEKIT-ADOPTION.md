# ForgeKit adoption

**Status:** adopted against the latest reviewed upstream baseline  
**Upstream repository:** `leenusdarnal/ForgeKit`  
**Pinned upstream main revision:** `1ce62fcc3eeea42f669e95da6c97dbd89b3867160fc295e11d2a7e7e2c04de0f`  
**Upstream revision date:** 29 December 2026  
**Adoption review:** 30 December 2026  
**License:** MIT

## Purpose and boundaries

ForgeKit is adopted as a language-agnostic engineering method, not as an application scaffold or a replacement framework. Gazette Desk's existing product decisions and project-owned guidance remain authoritative.

This adoption does not:

- replace the existing SvelteKit, Neon, Drizzle or Vercel architecture;
- change the metadata-only archive model or source-provenance rules;
- bring scanned-PDF OCR back into scope;
- add runtime or development dependencies, external services or integrations;
- import ForgeKit's documentation website, site components, templates, validator or CI workflows;
- copy ForgeKit-specific incidents as if they occurred in Gazette Desk;
- certify live agent-host compatibility, security, accessibility, data completeness or release readiness.

The project keeps its own instructions, design authority, known-failure register, quality checks and operational safeguards. ForgeKit supplies the method and review criteria.

## Adopted reusable skills

The five relevant language-agnostic skills remain:

1. `research-and-documentation`
2. `spec-driven-development`
3. `debug-and-verify`
4. `production-code-review`
5. `threat-modeling`

The canonical project copies are under `.agents/skills/`; `.github/skills/` contains the GitHub Copilot mirrors. Their current contents were compared with the five corresponding upstream skill files at the pinned revision and matched, so no unnecessary skill-file rewrite was made. The regression test in `tests/forgekit-skills.test.js` continues to enforce equality between the project canonical copies and their mirrors.

Select skills by documented trigger. Do not load all skills for every task. A skill file being present or read does not prove that an agent natively discovered or invoked it; describe actual use accurately.

## Latest six-control adoption baseline

The latest ForgeKit adoption workflow requires six controls. Gazette Desk maps them as follows.

| Control | Gazette Desk implementation | Status and evidence |
|---|---|---|
| 1. Canonical project instructions and agent compatibility | `AGENTS.md` is canonical. `.github/copilot-instructions.md` is a short adapter pointing to it. | Repository structure and adapter inspected. A live GitHub Copilot session has not been used to verify automatic instruction/skill discovery; compatibility is not claimed as runtime-certified. |
| 2. Project-owned design guidance | `DESIGN.md` is the single project design authority and is linked from `AGENTS.md`. | Existing draft retained. It records observed conventions and explicitly does not claim unverified design or accessibility acceptance. |
| 3. Project-owned known-failure memory | `docs/KNOWN-FAILURES.md` is linked from and required by `AGENTS.md`. | The register contains a verified Gazette Desk Prettier failure and its prevention/verification evidence. |
| 4. Safe engineering practice | `AGENTS.md` contains project-specific scope, evidence, approval, data-protection, change-integrity and reporting rules. | Updated to distinguish instruction discovery, skill use, safe actions and honest completion evidence. |
| 5. Project quality gates | `AGENTS.md` classifies baseline, conditional and optional checks and records the project's exact commands. | Existing CI checks are preserved; UI, data, trust-boundary and operational checks are conditional on the changed area. Optional diagnostics do not become universal merge blockers. |
| 6. Security and supply-chain controls | `AGENTS.md` defines least-privilege, production-data, secret-handling and third-party evaluation requirements. | Current CI workflows were inspected: action references use full commit SHAs and the CI workflows declare `contents: read`. This is a repository configuration check, not a broader security certification. |

### Instruction discovery limitation

The canonical instruction file and Copilot adapter exist, but file presence is not proof that an execution environment loaded them. An actual session in the target agent/client must confirm instruction precedence, skill discovery and usable permissions before making a runtime-compatibility claim. This remains an explicit verification item rather than an assumed success.

No additional host-specific adapters or duplicate instruction sources are added by this refresh. Maintain an adapter only where a real target environment needs it and the owner agrees to maintain it.

## Design method

The latest upstream design guidance was reviewed at the pinned revision:

- `docs/AGENT-DESIGN-GUIDE.md` for the inspect, task framing, reuse, implement and verify sequence.
- `docs/DESIGN-SPECIFICATION-STANDARD.md` for evidence labels, design authority, tokens, component contracts and responsive behavior.
- `docs/DESIGN-SYSTEM-GUIDE.md` for hierarchy, composition, typography, colour and surfaces.
- `docs/INTERFACE-DESIGN-AND-DATA-VISUALIZATION.md` for information architecture, interaction, accessibility and data presentation.
- `docs/DESIGN-SPECIFICATION-GUIDE.md` for human-facing review and approval of substantial design specifications.

The Gazette Desk's `DESIGN.md` remains the single project design source. ForgeKit contributes a method, not a visual style to copy. Product requirements, source integrity and platform constraints take precedence over stylistic preferences. Do not create another design specification when the existing one answers the need.

## Safe engineering, quality and security rules

The adopted operating approach is intentionally expressed in the project-owned `AGENTS.md`, rather than copied wholesale from upstream:

- Inspect the real repository and current instructions before acting; preserve user changes and established decisions.
- Separate verified facts, assumptions and unknowns; plan material changes and use the smallest complete fix.
- Obtain the required authorization before destructive, irreversible, costly, production-impacting or externally visible actions.
- Never suppress failures or weaken a required check to make CI green.
- Verify actual behavior, review the complete diff, and report checks that were skipped, blocked or not run.
- Classify checks as baseline, conditional or optional; make only reliable, owned and explicitly adopted checks merge blockers.
- Review dependency, action, service, API, skill, plugin and tool provenance, immutable revision, licence, permissions, data flow, secret access, maintenance, compatibility, cost and rollback before adoption.
- Use least privilege, protect secrets, validate untrusted inputs and preserve production data unless a specific mutation is authorized.

### Gazette Desk baseline verification

For application code, tests, runtime configuration, workflows or dependency changes, the required checks remain:

```sh
npm run check
npm run lint
npm test
npm run build
```

The package installation uses `npm ci` with the repository lockfile. Conditional checks include rendered-browser and accessibility review for UI work, migration/rollback review for data changes, threat modeling for trust-boundary changes, and relevant operational smoke checks. Lighthouse, property-based, mutation and other deeper diagnostics remain optional unless a risk-specific decision adopts them.

The project remains metadata-only: Gazette metadata, official PDF URL, SHA-256, file size and provenance relationships are retained. PDF text selection and page-level search are browser-local after a user opens the official document; scanned-page OCR is out of scope. No PDF binaries, extracted page text or OCR output are persisted.

## Upstream guidance reviewed

At the pinned revision, the following current ForgeKit guidance was reviewed and selectively mapped:

- `docs/FIRST-PROJECT-WORKFLOW.md` — existing-project adoption and six-control baseline.
- `docs/AI-AGENT-COMPATIBILITY.md` — instruction discovery, adapters and live-session verification.
- `docs/MAKE-NO-MISTAKES.md` — safe engineering practice.
- `docs/QUALITY-GATES.md` — baseline, conditional, optional and informational checks.
- `docs/SECURITY-AND-SUPPLY-CHAIN.md` — security boundaries and third-party assessment.
- `docs/SKILL-USAGE-AND-QUALITY.md` — skill selection and evidence states.
- `docs/KNOWN-FAILURES.md` — evidence-backed engineering lessons.

The relevant design guides are listed above. Upstream documents, workflows, templates and validator code are not copied merely to match their filenames.

## Maintenance

When refreshing ForgeKit again, inspect the upstream revision and change history, compare only the skills and guides relevant to Gazette Desk, preserve source/licence notices, adapt the six controls to current project needs, and verify the resulting checks. Update the pinned revision only after that review. Do not auto-import unrelated upstream changes or introduce a second source of truth.
