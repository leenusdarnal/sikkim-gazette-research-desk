---
name: debug-and-verify
description: Diagnose failing tests, CI, runtime errors, regressions and unexpected behavior through evidence-based root-cause analysis, minimal fixes and explicit verification. Use whenever something fails or behaves unexpectedly.
license: MIT
metadata:
  author: ForgeKit
  version: "1.0.0"
---

# Debug and Verify

## Non-negotiable rule

Do not guess, suppress symptoms or declare success without evidence. Preserve the original failure details.

## Workflow

1. Capture the exact failure: command/action, logs, error, exit code, commit, environment and recent changes.
2. Inspect relevant code, configuration, dependencies, data, runtime and surrounding history.
3. Reproduce the smallest reliable failure. If reproduction is impossible, state what evidence is available and what is missing.
4. Find the first meaningful error and distinguish root cause from downstream symptoms.
5. Form a falsifiable hypothesis. Identify the smallest experiment or test that can confirm or reject it.
6. Add or identify a regression test before changing behavior when practical. For a reproducible behavior defect with a meaningful automated test, run it against the unfixed behavior first and confirm that it fails for the expected reason. After the fix, rerun the same test and confirm that it passes. If a meaningful automated test is impractical (for example, for documentation-only or static configuration changes), state the alternative verification used.
7. Make the smallest safe fix that addresses the cause. Avoid unrelated refactoring during incident repair.
8. Run targeted verification, then related tests, static checks, build/package checks and end-to-end or deployment checks as applicable.
9. Inspect the full diff for side effects, unsafe workarounds and accidental changes.
10. Recheck the original failure in the actual target environment where possible.
11. Report cause, fix, evidence, skipped checks, residual risks and required follow-up.

## CI and automation

- Never disable a test, workflow, policy or security gate merely to turn a failure green.
- Do not hide failures with unconditional success commands, blanket ignores or silent fallbacks.
- Distinguish environment failures, permissions, flaky tests, product defects and dependency issues.
- Evaluate security advisories in context; do not automatically ignore genuine exposure or blindly block on irrelevant findings without analysis.
- A local pass is not proof of a hosted CI pass. Inspect the actual workflow run and commit.
- Do not report queued, cancelled, skipped or unavailable checks as passed.

## When evidence is incomplete

Stop before risky changes. State the evidence, uncertainty and safest next diagnostic step. Do not invent a root cause.

## Inputs

- The exact failure or unexpected behavior and its expected behavior.
- Command or action, complete relevant logs, exit code and timestamp.
- Commit/revision, environment, dependency versions and recent changes.
- Reproduction steps, affected scope and known workarounds.
- Relevant tests, CI run links or runtime evidence.

If logs contain credentials or personal data, redact them before sharing or recording.

## Outputs

Produce a diagnosis record containing:

- observed symptoms and reproduction status;
- environment, revision and evidence examined;
- the first meaningful failure and causal chain;
- hypotheses tested and evidence for/against each;
- confirmed root cause, or an explicit statement that it remains unknown;
- minimal fix and regression coverage;
- exact checks run, results and checks not run;
- residual risk and next diagnostic action.

Keep the original failure distinguishable from failures introduced during diagnosis or repair.

## Completion criteria

A fix is verified only when the original failure is retested against the intended revision/environment, relevant regression and surrounding checks pass, and the full diff is reviewed. If the original failure cannot be reproduced or target verification is unavailable, report the work as partially verified rather than complete.

## Stop and escalate

Stop before destructive data repair, production mutation, permission changes or costly operations without explicit authorization. Escalate when evidence suggests data corruption, active compromise, privacy exposure, safety impact or a failure beyond the authorized scope. Do not keep experimenting against production to force a reproduction.

## Not a substitute for

This skill does not replace incident command, forensic preservation, security incident response or a full production review. Use threat-modeling for systematic security risk analysis and production-code-review for independent assessment of the resulting change.

