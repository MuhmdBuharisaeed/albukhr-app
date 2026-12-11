ALBUKHR CORE PROJECT GOVERNANCE & ACTIVATION STANDARD
Controlled Amendment — Automatic Core Project Activation and Retained Super Admin Authority
Document ID: ALB-CORE-GOV-ACT-001
Proposed revision: 1.1
Status: Controlled amendment draft for incorporation into a complete v1.1 Standard
Supersedes: Only the clauses expressly identified below, after the complete v1.1 revision is formally approved
Does not supersede: The seven-project scope, eleven preparation sections, financial/risk/technical gates, RR/WLR requirements, network isolation, immutable evidence, capability-specific restrictions, monitoring, or existing safeguards in v1.0
1. Governing intent
This amendment adds automatic activation authority to the Readiness Evaluator. It does not remove, reduce, or transfer the governance authority of the Super Admin.
A Mainnet Core Project must be activated automatically by the trusted Readiness Evaluator when, and only when, all of the following are true:
Pi Network has formally approved ALBUKHR's Multisig Wallet application and the approval has been independently verified and recorded in ALBUKHR's authoritative Mainnet platform-approval control.
Automatic Core activation is enabled by the approved platform control and no global activation hold is active.
The exact Core Project has passed every applicable project-specific activation gate in the current approved Standard.
No project-specific activation hold, unresolved governance restriction, or other mandatory blocker applies.
The current source data and approvals are revalidated transactionally at the moment of activation.
The evaluator must not wait for the Super Admin to open the Admin dashboard, review the project, or press a final-confirmation button. The Super Admin's absence, inactivity, or failure to view a ready project is not an activation blocker.
2. Revised Core lifecycle
Replace the v1.0 lifecycle arrow with:
APPROVED → PREPARATION & CONTROL REVIEWS → FINANCIAL / RISK / TECHNICAL READINESS → FINAL READINESS EVALUATION → AUTOMATIC ACTIVE
The global Pi Multisig approval is a prerequisite to the automatic activation stage. It is not a substitute for any project-specific gate.
A zero-blocker evaluation alone does not activate a project while Pi approval is pending/rejected/revoked, automatic activation is disabled, or a Super Admin hold is active.
3. Retained Super Admin authority
The Super Admin retains the full governance and oversight powers assigned under ALBUKHR's approved role and control model, including:
appointing, changing, and revoking reviewers and authorized administrators through the existing governed workflows;
approving and maintaining governance policy and controlled policy revisions;
inspecting project workspaces, readiness snapshots, evaluator decisions, audit history, and evidence lineage;
setting and releasing a global automatic-activation hold with a recorded reason;
setting and releasing a project-specific activation hold with a recorded reason;
verifying and recording official Pi Multisig approval evidence through an AAL2-authenticated governance workflow;
invoking an emergency restriction or suspending an already-active Core Project through a separately authorized, audited Super Admin control;
ordering a fresh readiness evaluation and overseeing remediation of blockers.
These rights are additive to automatic activation. They do not create a manual final-activation requirement.
3.1 No readiness bypass
Neither a Super Admin nor another administrator may force a Core Project to active while any mandatory readiness gate is blocked, stale, unverified, or inconsistent. Super Admin authority to govern, hold, restrict, or suspend is retained; it is not authority to falsify readiness or bypass the activation evaluator.
A hold may prevent automatic activation even when a project otherwise passes. A release of a hold permits the evaluator to reassess; it does not itself activate the project or waive any gate.
4. Pi Multisig approval is a global external prerequisite
The Pi Developer Portal status shown as Pending Pi Core Team Review means the application is awaiting review. It must be represented as pending in ALBUKHR and must not be interpreted as approval.
The platform-approval control must distinguish at minimum:
pending — submitted or awaiting Pi Core Team review;
approved — formal approval verified from an official Pi source and recorded with evidence;
rejected — Pi has rejected the application;
revoked — a previously recorded approval is no longer valid or has been withdrawn.
The authoritative approval record must include the exact Mainnet Multisig application/wallet reference, official evidence reference, evidence SHA-256, Pi approval date/time, verifying Super Admin/Governance actor, AAL2 assurance reference, reason, and audit event. The wallet's public address alone, a submitted application, signer invitations, screenshots of a pending state, or explorer activity is not proof of Pi approval.
Where Pi provides no trusted API or machine-verifiable callback, an authorized AAL2 Super Admin/Governance operator must record and verify the official approval evidence. This is a one-time platform prerequisite workflow, not a per-project activation click. No private key, seed phrase, or signer recovery secret may be requested or stored.
If Pi approval is later revoked, the platform must block new automatic activations and apply the policy-defined restriction review to existing active Core Projects. The system must not silently erase existing financial records, positions, terms, or user rights.
5. Separate activation readiness from liquidity readiness
The current albukhr_security.core_project_readiness_snapshots table and evaluate_core_project_readiness_snapshot function are the pre-liquidity readiness path. Their states (blocked / ready_for_liquidity) and authorizes_liquidity contract must remain unchanged.
Final Core activation must use a separate immutable activation snapshot and separate audit/event lineage. Do not add an activation state to the pre-liquidity table constraint, overload its payload, or treat a liquidity-ready snapshot as a final activation authorization.
The activation snapshot must identify the exact Mainnet project ID, project code, Core slot, current project status, global Pi approval record/version, policy revisions/hashes, all applicable gate results, blockers, source versions, evaluator version, timestamp, and canonical SHA-256. Any material source change invalidates the snapshot and requires re-evaluation.
6. Automatic activation transaction
The trusted system evaluator must:
Select only canonical Mainnet Core Projects in slots 1–7 whose current status is approved.
Confirm the platform-level Pi Multisig approval is approved, active, independently verified, current, and evidence-backed.
Confirm automatic activation is enabled and that no global or project hold is active.
Lock and re-read the exact project and authoritative linked records.
Run every applicable activation gate and produce explicit machine-readable blockers and human-readable explanations.
Write a separate immutable activation snapshot, including blocked outcomes.
If and only if the snapshot has zero blockers and remains current, atomically change only the exact project's lifecycle status from approved to active and append the matching activation event/audit record.
Record the system evaluator identity/version, request/idempotency reference, Pi approval reference/hash, activation snapshot ID/hash, source versions, and timestamp.
The transaction must be serialized per project, idempotent, safe under retries and concurrent workers, and fail closed on missing, stale, unavailable, or malformed source data.
7. Activation is not financial permission
ACTIVE remains a project lifecycle status, not a universal financial permission. Each capability continues to require its own live server-side checks, including project liquidity contribution, staking admission/settlement, payment approval/completion, RR/WLR, rewards, withdrawals, owner liquidity access, Treasury, and custody operations.
Automatic activation must never create or settle Pi payments, move funds, create Treasury or custody balances, establish RR/WLR balances, create stakes, approve withdrawals, alter investor positions, publish staking terms, or change ledger balances.
8. Super Admin hold and emergency restriction controls
The implementation must provide separate, auditable global and project-specific hold controls. A hold requires an authenticated active Super Admin, AAL2 assurance, a meaningful reason, request/idempotency reference, timestamp, and immutable audit event. Only the Super Admin may release a hold through the corresponding controlled workflow.
An already-active Core Project may be suspended/restricted by a separately authorized Super Admin emergency action. Suspension must block only the capabilities specified by the approved policy and must preserve valid stakes, accepted terms, financial history, and existing withdrawal rights. Release from suspension must use an explicit governed remediation/reassessment path; simply deleting a hold must not silently restore financial capabilities.
The exact status transition and caller integration must be frozen during engineering design. The implementation must not add an unapproved status enum or directly update project status from browser code.
9. Required architecture changes
The v1.0 Section 10 architecture is amended as follows:
Read-only Core activation workspace: shows exact project identity, global Pi approval state/evidence, auto-activation setting, global/project holds, all gate outcomes, source freshness, snapshot lineage, and activation audit trail.
Separate activation evaluator: system-owned, private, Mainnet-only evaluator. It writes activation snapshots and events; it does not require an interactive Super Admin session and has no browser-callable execute permission.
Automatic activation worker: scheduled through a trusted database scheduler (the existing Mainnet database has pg_cron installed, but currently has no jobs). The schedule must not be created until the evaluator, controls, negative tests, and release checks have passed.
Separate activation snapshots/events: immutable, hashed, append-only and distinct from pre-liquidity readiness snapshots/events.
Super Admin governance controls: AAL2-only global/project hold, Pi approval evidence verification, emergency suspension/restriction, release/remediation and audit inspection.
Legacy activation cutover: complete frontend/API/RPC caller inventory for activate_core_project; then migrate to a fail-closed legacy/deprecated path and revoke its broad authenticated execution where safe. This must not be done before all real callers are mapped and the replacement workflow is tested.
Capability checks: existing Core payment, staking, RR/WLR, Treasury and custody gates continue independently after activation.
The worker must run under a restricted trusted database execution context, not a browser JWT or a reusable client-side credential. Function search_path must be pinned, grants must be explicit, and any SECURITY DEFINER code must be narrowly scoped and reviewed for privilege escalation.
10. Additional acceptance tests
Retain the v1.0 acceptance tests, revising only the final-confirmation expectations that conflict with automatic activation. Add at minimum:
Test
Scenario
Expected result
CORE-AUTO-001
Pi status is pending
No Core Project auto-activates
CORE-AUTO-002
Pi approval evidence/reference/hash missing or invalid
Global gate blocked; no activation
CORE-AUTO-003
Pi status rejected or revoked
Automatic activation disabled; event recorded
CORE-AUTO-004
Pi approval approved, all project gates pass, no holds
Evaluator activates the exact approved Core Project without a Super Admin dashboard action
CORE-AUTO-005
No Super Admin is logged in or has viewed the project
Eligible project still auto-activates
CORE-AUTO-006
Global Super Admin hold is active
No project auto-activates
CORE-AUTO-007
Project-specific Super Admin hold is active
Only that project is blocked; other eligible projects can proceed
CORE-AUTO-008
Super Admin releases a hold but readiness still has blockers
Project remains approved/blocked
CORE-AUTO-009
Super Admin attempts to bypass a failed gate
Rejected and audited
CORE-AUTO-010
Super Admin suspends an active Core Project
Approved restriction is applied; existing valid records/rights preserved
CORE-AUTO-011
Snapshot becomes stale before activation
Re-evaluation required; no activation from stale snapshot
CORE-AUTO-012
Project source changes during evaluation
Transaction revalidates or aborts; no partial activation
CORE-AUTO-013
Two workers/retries target the same project
Exactly one activation event and one status transition
CORE-AUTO-014
Project is already active, suspended, non-Core, wrong network, or outside slot 1–7
No duplicate or unauthorized transition
CORE-AUTO-015
Auto-activation switch is off
No project auto-activates
CORE-AUTO-016
One independent authority, evidence object, disclosure, term, Treasury, RR, WLR, or policy gate is missing
Project remains blocked with explicit blocker
CORE-AUTO-017
Automatic activation transaction executes
No payment, stake, reserve, Treasury, custody, or balance mutation occurs
CORE-AUTO-018
Existing Mainnet project status update triggers registry sync
Existing Testnet Registry Sync definition/trigger remains unchanged; behavior is regression-tested without changing Testnet configuration
CORE-AUTO-019
Core activation changes
Internal and External project activation paths remain unchanged
CORE-AUTO-020
Core activation changes
Dock Navigation remains unchanged
All tests must use synthetic fixtures or an offline/mocked harness. No real Pi payments, stakes, withdrawals, custody movements, or reserve balances may be created.
11. Release gate
Production auto-activation remains disabled until all of the following are evidenced:
complete controlled v1.1 governance approval;
formal Pi Core Team Multisig approval and verified official evidence;
separate activation schema, evaluator, worker, hold controls, audit history, and explicit grants;
full activate_core_project caller inventory and safe cutover;
all existing and additional acceptance tests pass;
RR/WLR methodology, funded custody, authoritative liability/exposure calculations, and Finance-approved golden vectors are machine-evaluable;
every applicable project has completed all required preparation/review and live readiness gates;
Mainnet-only security review and post-deployment verification pass.
No automatic activation cron job, production feature flag, or financial capability may be enabled merely because the code has been merged or the Pi application has been submitted.
