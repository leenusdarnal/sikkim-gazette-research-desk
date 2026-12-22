---
name: spec-driven-development
description: Turn project ideas and feature requests into clear requirements, architecture decisions, acceptance criteria, delivery plans and reviewable implementation slices. Use for new projects, substantial features, refactors or migrations.
license: MIT
metadata:
  author: ForgeKit
  version: "1.0.0"
---

# Spec-Driven Development

Use this skill before substantial implementation. The purpose is to remove ambiguity and make success verifiable.

## Workflow

1. Understand the outcome, intended users, problem, constraints, non-goals and success measures.
2. Inspect the repository and existing documentation before asking for information already available.
3. Separate confirmed requirements, assumptions, options and unresolved questions.
4. Identify risks involving security, privacy, data, reliability, cost, operations, compatibility and scope.
5. Compare feasible approaches. Choose the simplest approach that meets the requirements.
6. Define architecture and interfaces at the level needed to implement safely. Do not design speculative features.
7. Write observable acceptance criteria and failure/edge-case expectations.
8. Break the work into small, coherent, testable delivery slices.
9. For each slice, identify expected changes, dependencies, test evidence and rollback considerations.
10. Keep the plan current as discoveries change scope. Report deviations and seek approval when they materially change the agreed outcome.

## Required spec contents

For a new project or substantial change, use the relevant templates and cover:
- problem, goals and non-goals;
- users and key scenarios;
- functional and non-functional requirements;
- constraints, assumptions and dependencies;
- architecture and important decisions;
- data, interfaces and trust boundaries;
- security, privacy and failure handling;
- acceptance criteria;
- verification strategy;
- delivery phases, risks and rollout/rollback.


## Optional change-record pattern

For substantial, long-running or multi-pull-request work, keep a small change folder alongside the implementation so the reason for the change remains reviewable. It may contain:

- a proposal stating the problem, intended outcome, scope and non-goals;
- a specification delta describing only the behavior being added, changed or removed;
- a design note for material decisions and alternatives;
- a task list grouped by independently testable user journey or delivery slice;
- verification evidence and unresolved limitations.

Prioritize user journeys where useful. Give each important journey an independent test and observable acceptance scenarios; define measurable success criteria where a user or operational outcome can be measured. Review the proposal and specification delta before implementation when the change is material. During implementation, revise the affected artifacts when evidence changes the plan rather than forcing work through rigid phases. Keep the artifacts in the same branch/PR as the code so reviewers can compare intent, requirements and implementation. Sync or archive a change record only after the implementation is accepted and shipped; do not mark it complete merely because its documents or task checkboxes exist.

This is an optional file convention, not a requirement to install a specification CLI or adopt a particular folder layout. Keep small fixes lightweight. Tests and verification remain governed by the project quality contract and task risk; never weaken an explicit test requirement because an upstream template labels tests optional.

## Principles

- User requirements take precedence over defaults or personal preference.
- Ask only questions that block safe or correct progress. Otherwise make a conservative, clearly labelled assumption.
- Avoid premature abstraction, unnecessary services and dependencies.
- Make acceptance criteria testable, not subjective statements such as "works well".
- Do not equate a written plan, generated files or code completion with a delivered feature.

## Completion

A slice is complete only when its acceptance criteria are met, relevant verification has been performed, the diff has been reviewed and remaining limitations are disclosed.

## Inputs

- A project brief or feature request and the intended user outcome.
- The current repository state, existing architecture and relevant instructions.
- Constraints, dependencies, known risks, deadlines and owner decisions.
- Existing acceptance criteria or tests, if any.

For an incomplete request, first inspect available project context. Ask only for missing information that blocks safe or correct planning.

## Outputs

Produce the smallest useful specification and plan, with:

- problem, users, goals and explicit non-goals;
- confirmed requirements, assumptions and unresolved questions;
- constraints, dependencies and important trust/data boundaries;
- architecture decisions and alternatives where a decision is needed;
- observable acceptance criteria, including important negative and failure cases;
- small delivery slices with dependencies, verification evidence and rollback considerations;
- owner approvals required before consequential work.

Maintain traceability from each important outcome to a requirement, acceptance criterion and planned verification.

## Completion criteria

Planning is complete when the next slice is bounded, its acceptance criteria are observable, relevant risks and dependencies are explicit, and the owner knows which decisions require approval. A long specification is not inherently better than a concise one.

## Stop and escalate

Do not turn an unresolved assumption into an approved requirement. Pause when user intent conflicts, data ownership or authorization is unclear, a major architecture choice is not approved, or the plan implies destructive, irreversible, costly or externally visible work. Present the decision and its consequences.

## Not a substitute for

This skill does not implement the feature, prove feasibility, perform a threat assessment or verify code. Use research-and-documentation for uncertain external facts, threat-modeling for material security boundaries, and debug-and-verify or production-code-review during implementation and release.

