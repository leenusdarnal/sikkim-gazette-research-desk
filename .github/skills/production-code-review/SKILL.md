---
name: production-code-review
description: Review software changes and system designs for security, correctness, reliability, usability, accessibility, performance, maintainability and release readiness. Use before merging, releasing or when asked for a production-readiness review.
license: MIT
metadata:
  author: ForgeKit
  version: "1.0.0"
---

# Production Code Review

Review the actual diff and surrounding context. Prioritize actionable defects over stylistic preferences.

## Review order

1. Security and privacy: authentication, authorization, input validation, injection, secret handling, data exposure, unsafe redirects, request forgery, dependency/supply-chain risk and sensitive logging.
2. Correctness: edge cases, race conditions, state consistency, error handling, retries, idempotency, transaction boundaries and compatibility.
3. Data integrity: validation, schema and migration safety, access control, retention, deletion, backup and recovery.
4. Reliability: timeouts, resource limits, partial failures, dependency outages, retry storms and graceful degradation.
5. Usability and accessibility: task completion, clear feedback, keyboard and assistive technology support, readable errors and responsive behavior where relevant.
6. Performance and cost: unnecessary work, query patterns, caching, resource consumption, scalability and operational costs.
7. Maintainability: cohesion, complexity, duplication, type safety where applicable, documentation and operational clarity.
8. Tests and release: meaningful regression coverage, CI quality, migration safety, rollback, observability and deployment procedures.

## Findings format

For each finding include:
- severity: Critical, High, Medium or Low;
- exact file/line, behavior or system boundary;
- impact and conditions required to trigger it;
- evidence or reproduction steps;
- concrete remediation.

Separate confirmed defects from questions and risks. Do not invent vulnerabilities, speculate as fact or claim tests were executed when they were not.

## Final assessment

Summarize blockers, non-blocking improvements, coverage reviewed, checks not performed, deployment/migration risks and a clear merge/release recommendation. If no findings are identified, state the limits of the review.

## Inputs

- The exact commit, pull request or change set under review.
- The relevant requirements, architecture decisions and acceptance criteria.
- Test results, CI runs, migration plans and deployment context where available.
- The review scope, environment and any known constraints.

If the diff or target revision is unavailable, state that the review cannot be completed and request the exact artifact. Do not review an imagined or stale change set.

## Outputs

Produce a prioritized review with:

- revision and scope reviewed;
- findings using the severity and evidence format above;
- exact file/line or affected boundary and conditions for each finding;
- confirmed defects separated from questions and residual risks;
- areas reviewed and areas not reviewed;
- checks independently executed versus results merely supplied by others;
- merge/release recommendation and required follow-up.

A no-findings result must state the review limits and must not imply proof of absence of defects.

## Completion criteria

The review is complete when the exact change set and relevant context have been examined, findings are actionable and evidence-based, high-impact risks are called out, and the recommendation explains any blockers. Re-review changed code after material revisions.

## Stop and escalate

Escalate critical or high-impact security, privacy, data-integrity or safety findings promptly. Do not approve around an unresolved critical issue. Pause if authorization, data ownership, release target or review scope is ambiguous. Do not perform intrusive testing outside the approved scope.

## Not a substitute for

This skill is not a penetration test, formal verification, accessibility certification, performance benchmark or operational readiness exercise. Recommend those activities when risk and scope justify them, and state when they were not performed.

