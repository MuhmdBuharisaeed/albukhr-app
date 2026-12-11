ALBUKHR Core Project Automatic Activation — Technical Design
Design ID: ALB-CORE-AUTO-TECH-001
Version: 1.0
Scope: Mainnet Core Projects only; slots 1–7
Status: Engineering design for review; not a production migration
1. Current verified Mainnet state
This design is based on read-only inspection of the Mainnet Supabase project (ribpntyqdleytsyktdfb) and the current app/API repositories.
albukhr_security.activate_core_project(p_project_id,p_reason) is a legacy SECURITY DEFINER RPC. It requires AAL2 but presently allows super_admin, finance_admin, or approval_admin; it checks only a narrower subset (Treasury/liquidity and published effective terms), performs approved → active, and does not bind activation to the full immutable readiness snapshot/hash or the Pi Multisig approval.
The current evaluate_core_project_readiness_snapshot is a pre-liquidity evaluator. It requires a Super Admin and writes the existing liquidity snapshot state contract. It is not a final activation evaluator.
core_project_readiness_snapshots is immutable and has a validated constraint allowing only (blocked,false) and (ready_for_liquidity,true). This table must not be altered or reused for activation.
assert_core_project_liquidity_readiness_snapshot_v1 validates that separate liquidity authorization contract.
get_core_project_lifecycle_workspace is a simplified, read-only lifecycle summary, not the complete activation gate evaluator.
pg_cron and cron.job exist. There are currently zero cron jobs.
No Mainnet table was found for Pi Multisig approval, platform approval, global auto-activation hold, project activation hold, or Core activation snapshot.
public.projects.status supports approved, active, and suspended among its existing values. Do not add enum/status values without a separately approved migration.
public.projects has an existing trg_notify_testnet_project_registry_sync trigger. It calls the existing Testnet registry-sync Edge Function for Mainnet project changes. It must remain untouched; any Mainnet status update side effects must be documented and regression-tested without modifying Testnet.
The external_project_active_status_guard trigger only guards transition to active for project_type='external'. Do not alter it or Internal activation logic.
2. Current readiness blockers
The latest read-only baseline found seven approved Core Projects and seven preparation profiles. There are 77 section records (11 per project). Only Azman has draft section content; six projects have no preparation content yet. None has a final activation snapshot.
Financial and platform dependencies still block production readiness:
no active verified Mainnet global PI receiving wallet; its candidate record has no verification evidence/hash or verified/activation timestamp;
no Core Project Treasury records or settled liquidity records;
no RR or WLR custody accounts/balances;
no authoritative RR liability/settlement ledger and no approved initial RR establishment rule;
no machine-evaluable WLR risk-class/exposure calculation or Finance-approved RR/WLR golden vectors;
no published/effective staking terms (the term rows inspected are approved, not published);
no complete published disclosure/consent linkage;
no active financial-control/reviewer grants in the prior baseline;
no platform-level Pi Multisig approval record.
Therefore, no Core Project is eligible for automatic activation today. The current Pi Developer Portal screenshot says Pending Pi Core Team Review; it is pending evidence only.
3. Target components
3.1 Platform Pi approval control
Create a private Mainnet-only control record, logically equivalent to core_platform_pi_approval_controls, holding:
singleton/control key and network='mainnet';
exact Multisig wallet/application reference;
approval_status with pending, approved, rejected, revoked;
official approval evidence reference and canonical SHA-256;
Pi approval timestamp/reference;
verifier Admin user ID, AAL2 verification context, reason, and audit metadata;
controlled history of status/evidence changes.
Only an active AAL2 Super Admin (or a formally delegated Governance authority if the approved role matrix explicitly allows it) can record or amend the verified Pi approval state. A public wallet address, the pending screen, signer notifications, or block explorer activity are not sufficient approval evidence. No private key or seed phrase fields are allowed.
There is no verified Pi Core Team approval API/callback in the inspected ALBUKHR code. Unless an official integration is separately researched and approved, the initial workflow must rely on authorized human verification of official Pi evidence. This is a one-time platform-level gate; it does not reintroduce manual per-project activation.
3.2 Automatic activation switches and holds
Add a separate private singleton control for Mainnet Core automatic activation:
auto_activation_enabled (default false);
global_hold_active (default true or an equivalent safe-closed initial state);
reason, actor, timestamp, request ID, and history;
current Pi approval control reference/version.
Add a per-project hold relation scoped to exact Mainnet Core project ID and slot. Holds are independent of the project preparation profile and must be append-only audited. A hold stops automatic activation but never marks a project ready or clears its blockers.
The Super Admin must be able to set/release global and project holds using AAL2-only RPCs. A release only permits re-evaluation. It never directly sets projects.status='active'.
3.3 Separate immutable activation snapshots
Create a new private table, logically equivalent to core_project_activation_snapshots, separate from core_project_readiness_snapshots.
Minimum fields:
UUID ID, Mainnet project ID, Core slot, project code;
sequential snapshot number per project;
activation evaluation state (blocked or ready_to_activate);
snapshot_payload JSONB and canonical SHA-256;
evaluator version, creation time, request/idempotency key;
system evaluator identity/type (not a fabricated Admin user);
Pi approval control/version and policy revision/hash references.
The table must have immutable update/delete protection and a hash-validation trigger. System evaluation actor must be represented separately from an Admin actor; do not fake an admin UID merely to satisfy the existing pre-liquidity table's non-null FK.
3.4 Activation events and audit
Use a separate append-only core_project_activation_events or a controlled equivalent with explicit event types:
readiness evaluated/blocked;
activation eligible;
project automatically activated;
global/project hold set/released;
Pi approval status changed/revoked;
active Core Project suspended/restricted and remediation released.
Store project identity, event actor type (system or admin), nullable admin UID where appropriate, request ID, snapshot ID/hash, approval record/hash, evaluator version, reason, event payload, and timestamp. Do not mutate old events.
4. Evaluator and worker behavior
4.1 Candidate selection
The worker selects only:
network='mainnet';
project_type='core';
core_slot BETWEEN 1 AND 7;
current status='approved';
exact project identity and current approved project decision lineage.
The global Pi control must be formally approved and evidence-backed; auto_activation_enabled=true; global_hold_active=false; no project hold; and no emergency restriction. Any missing or invalid control fails closed.
4.2 Gate evaluation
The evaluator must read authoritative current Mainnet data, not browser JSON or cached UI flags. It must incorporate every approved activation gate in the controlled Standard, including:
exact project/network/type/slot and current approval;
all 11 mandatory preparation sections, exact current approved immutable versions, independent reviewers and evidence objects;
funding/economic reconciliation and required Finance/Treasury review;
approved Risk/Compliance methodology and project-assigned risk category;
independently verified and activated global PI receiving wallet plus exactly one aligned Core Treasury record;
verified eligible project liquidity and exact Mainnet Pi payment evidence/ledger reconciliation;
RR custody, independently verified settled assets, obligations and approved initial RR establishment rule;
WLR custody, approved risk class, eligible exposure calculation, 100% initial coverage and Finance-approved golden vectors;
published, currently effective project terms with approved duration and exact disclosure/consent linkages;
approved/published disclosure and consent evidence;
server-side technical/security controls and all capability-specific checks required by policy;
effective approved global financial policy revision/hash, current source versions, snapshot freshness, global Pi Multisig approval and no holds.
A missing, stale, unavailable, inconsistent, unverified, or malformed source is a blocker. The evaluator must return stable blocker codes and actionable messages. No numerical risk thresholds, missing RR opening formula, or golden vectors may be invented by engineering.
4.3 Atomic activation transaction
For each candidate, within a single DB transaction:
acquire a per-project transaction advisory lock;
lock/re-read the exact project row and relevant control rows;
revalidate Pi approval, global enablement, holds, source freshness, and every mandatory gate;
write an immutable activation snapshot and append-only evaluation event;
if blocked, commit the blocked snapshot/event and leave project status unchanged;
if ready, repeat critical time-of-check/time-of-use checks under the same transaction;
update only that exact row from approved to active;
insert one immutable auto_activated event plus audit record containing the exact snapshot/hash, Pi approval reference/hash and request ID;
commit all lifecycle changes atomically.
Concurrency must be controlled with row locks and a transaction-scoped advisory lock. Replays must return the original result or a deterministic no-op; no duplicate activation event or status update is allowed. The worker must not accept a browser-supplied project readiness flag, actor, or snapshot as authority.
4.4 Scheduled execution
The current Mainnet DB has pg_cron installed and no jobs. Use a restricted scheduled database function, with a conservative cadence (for example, every 5 minutes) only after load tests and security review.
The scheduler executes a private system function. No anon, authenticated, or browser-callable permission is granted to the worker. Use a fixed empty search_path in SECURITY DEFINER functions and fully qualified schema names. Only the scheduler owner/privileged database role should be able to invoke the worker. Monitor cron.job_run_details for failures and missed runs.
Do not create the cron job in this design package. Add it only after all acceptance tests pass and a separately approved release step sets the auto-activation control to enabled. Initially, the global activation control remains safe-closed.
5. Retaining Super Admin controls
Super Admin controls are independent of the worker:
inspect activation workspace, blockers, immutable snapshots, evidence, and event history;
verify official Pi approval evidence and manage approval status through an authenticated workflow;
set/release global activation hold;
set/release per-project activation hold;
retain reviewer appointment, admin role, and controlled-policy governance;
invoke separately authorized emergency suspension/restriction for an active Core Project;
initiate re-evaluation after a correction or hold release.
Super Admin must not have a force activate path that skips readiness. A manual status update from the browser must remain prohibited. The precise existing suspension/resume RPC path has not yet been found in the inspected Core functions; map it before defining the final status transition. If no safe Core-specific path exists, add one with AAL2, reason, idempotency, immutable audit and capability-specific restrictions.
6. Legacy activation RPC cutover
The existing activate_core_project grant is currently authenticated. Its role check accepts super_admin, finance_admin, and approval_admin, which conflicts with v1.0 test CORE-ACT-027 (Finance/Approval Admin must not final-activate).
Before revoking or replacing it:
search every installed app/admin repository and all frontend/API callers;
inspect database function dependencies and RPC grants;
identify any external callers or cached frontend assets;
ship/readiness-test the replacement evaluator and controls;
transition old UI/API calls to read-only workspace / request reevaluation;
only then make the old function fail closed and revoke broad authenticated execution;
verify no remaining caller depends on snapshot-free activation.
The old RPC must never become a service-role shortcut for auto activation. The worker should use its own private evaluator/transaction contract.
7. External side effects and protected architecture
Do not alter external_project_active_status_guard, activate_external_project, Internal activation logic, or other project classes.
Do not alter the existing trg_notify_testnet_project_registry_sync trigger or public.notify_testnet_project_registry_sync() function. The current trigger enqueues the existing Testnet registry synchronization notification for Mainnet project changes; this coupling must be regression-tested and documented, not silently removed.
Do not modify Dock Navigation.
Do not modify historical term versions or investor records.
Do not change the existing pre-liquidity snapshot table or assertion function.
Do not enable CORE_LIQUIDITY_U2A_ENABLED or any payment/withdrawal/staking rail as a side effect of project auto activation.
8. Release sequence and gates
Approve complete controlled Core governance Standard v1.1.
Complete Pi Multisig approval record workflow and verified evidence.
Finalize schema and exact function signatures from fresh Mainnet catalog inventory.
Build the activation snapshot, global/per-project control, hold, event, evaluator and worker using additive migrations.
Build isolated/offline tests, including negative, stale-source, replay, concurrency, access-control, and no-financial-write cases.
Complete full legacy caller inventory; prepare safe cutover.
Deploy with global auto activation off and no cron job.
Read-only verify grants, constraints, triggers, policies, and no project statuses changed.
After successful release acceptance and verified Pi approval, schedule the worker and enable auto activation through the AAL2 Super Admin control.
Monitor cron runs, activation events and capability-specific financial controls.
9. Required test cases
Pi pending/rejected/revoked/missing evidence always blocks.
Pi approved but global switch off or global hold on blocks.
Project hold blocks only the held project.
No Super Admin is logged in: eligible project still auto-activates.
Super Admin sees but does not click anything: eligible project still auto-activates.
Super Admin release hold: only triggers reevaluation, never direct activation.
Super Admin force-activate attempt with blockers: denied and audited.
Missing/invalid independent reviewer, version, evidence object, global wallet, Treasury, payment evidence, RR, WLR, risk methodology, terms, disclosure, consent, policy, or security control: blocked with exact blocker.
Any source change or hash mismatch immediately before activation: blocked/re-evaluated.
Duplicate scheduler run, transaction retry, and two concurrent workers: one project state transition and one activation event.
Already active/suspended/archived or non-Core/wrong-network/wrong-slot project: no activation.
Automatic activation creates no financial/payment/stake/Treasury/custody/reserve/withdrawal records.
Existing pre-liquidity evaluator and assertions still behave unchanged.
External/Internal flows unchanged; Dock Navigation unchanged; Testnet registry sync function/trigger unchanged.
10. Non-production rule
This document is an engineering design. It is not executable SQL, a deployment instruction, approval to schedule a cron job, or authorization to change a project to active. No production activation change is complete until a separately reviewed implementation package, all acceptance evidence, and release authorization exist.
