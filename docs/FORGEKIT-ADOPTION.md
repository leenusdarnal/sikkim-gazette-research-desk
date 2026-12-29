# ForgeKit adoption

**Status:** adopted for repository engineering workflow and design method  
**Upstream:** [leenusdarnal/ForgeKit](https://github.com/leenusdarnal/ForgeKit)  
**Pinned source revision:** [a10eccc39faac843ed2c86ea7476e64681325fd3fb9803acad585d6d11d66cac](https://github.com/leenusdarnal/ForgeKit/commit/a10eccc39faac843ed2c86ea7476e64681325fd3fb9803acad585d6d11d66cac)  
**Source snapshot date:** 21 December 2026  
**License:** MIT

## What is adopted

This repository adopts ForgeKit's five core, language-agnostic skills:

1. Research and Documentation
2. Spec-Driven Development
3. Debug and Verify
4. Production Code Review
5. Threat Modeling

The upstream skill files are retained verbatim, including their ForgeKit attribution, metadata and MIT license declaration. The in-repository copies under `.agents/skills/` are canonical for this project. Matching copies under `.github/skills/` provide GitHub Copilot discovery and must remain byte-identical.

The project-specific operating rules live in the root `AGENTS.md`. GitHub Copilot is directed to the same rules through `.github/copilot-instructions.md`.

## Adoption boundaries

ForgeKit is adopted as an engineering workflow, not as a framework or application scaffold. This change does not:

- replace the existing SvelteKit, Neon, Drizzle or Vercel architecture;
- change the approved metadata-only Gazette archive model;
- add runtime or development dependencies;
- import ForgeKit's documentation website, templates, examples, validator or CI workflows;
- create a new product feature or alter production data;
- certify security, accessibility, data completeness or release readiness.

Only the guidance relevant to the Gazette Desk is enforced through `AGENTS.md`. The project roadmap, implementation tracker and operations runbook remain the source of truth for project scope, acceptance and operational status.

## Skill selection and maintenance

Select skills by task risk and type; do not impose all five on every small edit. For a future ForgeKit refresh, review the upstream release and change history, compare each adopted skill, update both mirrors together, update this pinned revision and verify byte-for-byte parity. Do not update skills automatically without reviewing changes against this project's constraints.


## Known failures and engineering lessons

This repository also adopts ForgeKit's [Known Failures and Engineering Lessons](https://github.com/leenusdarnal/ForgeKit/blob/d78dae20069803a6bd464e275615660a071d2d266/docs/KNOWN-FAILURES.md) practice. The Gazette Desk keeps a project-specific, evidence-backed register at [`docs/KNOWN-FAILURES.md`](KNOWN-FAILURES.md), rather than importing ForgeKit's unrelated repository-specific examples.

Before changing code, tests, configuration or operational documentation, scan the lesson titles and verify whether a relevant entry still applies. After a meaningful fix, update an applicable lesson or add a concise entry only after its cause, prevention and verification are established. The register is engineering memory, not a CI log, issue tracker or substitute for the adopted `debug-and-verify` skill.

## Design method adopted

This project also adopts ForgeKit's design workflow and design-specification method from upstream revision [d78dae20069803a6bd464e275615660a071d2d266](https://github.com/leenusdarnal/ForgeKit/commit/d78dae20069803a6bd464e275615660a071d2d266):

- [Agent Design Guide](https://github.com/leenusdarnal/ForgeKit/blob/d78dae20069803a6bd464e275615660a071d2d266/docs/AGENT-DESIGN-GUIDE.md) for the task-first inspect/reuse/implement/verify workflow.
- [Project Design Specification Standard](https://github.com/leenusdarnal/ForgeKit/blob/d78dae20069803a6bd464e275615660a071d2d266/docs/DESIGN-SPECIFICATION-STANDARD.md) for evidence labels, design authority, tokens, component contracts and responsive behavior.
- [ForgeKit Design Playbook](https://github.com/leenusdarnal/ForgeKit/blob/d78dae20069803a6bd464e275615660a071d2d266/docs/DESIGN-SYSTEM-GUIDE.md) for task hierarchy, composition, typography, colour, surfaces and visual critique.
- [Interface Design and Data Visualization Guide](https://github.com/leenusdarnal/ForgeKit/blob/d78dae20069803a6bd464e275615660a071d2d266/docs/INTERFACE-DESIGN-AND-DATA-VISUALIZATION.md) for interaction, information architecture, accessibility and data presentation.

The Gazette Desk's project-owned [design specification](../DESIGN.md) is the single place for its visual and interaction baseline. It is intentionally marked as a draft based on observed source code and the dated `.better-design/app-review.md` audit; it does not claim unverified responsive, accessibility or visual acceptance.

ForgeKit contributes the method, not the product's appearance. Existing Gazette Desk tokens, source-integrity requirements, product decisions and platform constraints remain authoritative. The design guide does not authorize a wholesale redesign, new UI dependencies or copying ForgeKit site components/styles.

The regression tests in `tests/forgekit-skills.test.js` verify that every canonical `.agents/skills/` file remains byte-for-byte identical to its `.github/skills/` Copilot mirror. This keeps CI deterministic and offline; upstream changes still require a deliberate review before the pinned revision and both local copies are updated.
