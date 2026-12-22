---
name: threat-modeling
description: Identify assets, trust boundaries, threat scenarios and practical security controls for projects, features, integrations and architecture changes. Use before implementing sensitive or internet-exposed functionality and when material trust boundaries change.
license: MIT
metadata:
  author: ForgeKit
  version: "1.0.0"
---

# Threat Modeling

## Purpose

Identify credible ways a system or feature could be misused or compromised, then translate the findings into requirements, controls and verification. A threat model is a living risk analysis, not proof that a system is secure.

## Workflow

1. **Set scope.** Identify the system, feature, environment, intended use, out-of-scope components and assumptions.
2. **Identify assets.** List sensitive data, credentials, valuable operations, service availability, user safety and business-critical resources.
3. **Identify actors.** Include ordinary users, administrators, external services, automation, compromised accounts and plausible attackers. Do not assume all users or dependencies are trusted.
4. **Map flows and boundaries.** Document entry points, data flows, storage, identities, privileged actions, external dependencies and trust boundaries.
5. **Enumerate threats.** Use a suitable method such as STRIDE as a prompt, not a mandatory checklist. Consider spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege, abuse of business logic, supply-chain compromise and data loss.
6. **Assess risk.** Record likelihood, impact, reachability, preconditions and existing controls. Avoid unsupported precision; explain the reasoning.
7. **Choose mitigations.** Prefer prevention and secure defaults. Consider least privilege, explicit authorization, validation, isolation, rate limits, safe error handling, auditability, encryption and recovery as appropriate.
8. **Define verification.** Turn each important mitigation into a test, review question, configuration check or operational control.
9. **Record residual risk.** Identify accepted risks, owner, rationale, expiry/review trigger and conditions that require escalation.
10. **Revisit.** Update the model when data, architecture, permissions, integrations, threat exposure or user impact changes.

## Required output

Produce a concise threat-model record containing:

- scope and assumptions;
- assets and security objectives;
- actors and trust boundaries;
- important data flows and entry points;
- credible threat scenarios and impact;
- existing controls and identified gaps;
- prioritized mitigations with owners;
- verification evidence required;
- residual risks and revisit triggers.

## Rules

- Do not invent vulnerabilities or present theoretical possibilities as confirmed defects.
- Distinguish observed facts, plausible scenarios and unknowns.
- Do not expose real secrets, exploit credentials or private user data in reports.
- Do not perform intrusive testing without authorization and a defined scope.
- Escalate material risks involving data loss, account compromise, safety, regulated data or production systems.
- Use the production-code-review skill to inspect implemented controls and tests.

## Inputs

- System/feature description, intended use and environment.
- Architecture diagrams, data-flow descriptions, interfaces and deployment boundaries where available.
- Assets, data classifications, user roles, privileged operations and external dependencies.
- Existing security controls, abuse reports, compliance constraints and assumptions.
- Defined authorization and scope for any validation activity.

If architecture or data flows are unknown, record the uncertainty rather than inventing components or trust boundaries.

## Outputs

Produce a threat-model record containing the required output above, plus a traceable threat register. For each scenario record:

- threat ID and affected asset or boundary;
- actor, preconditions and attack path at a conceptual level;
- security property affected and plausible impact;
- existing controls and evidence for their effectiveness;
- likelihood rationale and severity/priority;
- recommended mitigation, owner and verification method;
- residual risk and review trigger.

Prioritize threats by credible impact and reachability, not by the number of checklist items.

## Completion criteria

The model is useful when important assets and trust boundaries are visible, credible scenarios are linked to mitigations, owners and verification, and residual risks are explicit. It must be understandable to the project owner and maintainers who will implement the controls.

## Stop and escalate

Escalate plausible active compromise, exposed credentials, sensitive-data exposure, safety threats or high-impact unmitigated risks. Do not probe live systems, exploit vulnerabilities or access data without explicit authorization and defined scope. Mark unverified assumptions clearly.

## Not a substitute for

A threat model is not a penetration test, compliance certification, secure-code review or proof of security. Use production-code-review to inspect implemented controls and tests; engage qualified specialists where the risk, regulation or system criticality requires it.

