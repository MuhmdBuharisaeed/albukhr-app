ALBUKHR CORE PROJECT GOVERNANCE & ACTIVATION STANDARD
Document ID: ALB-CORE-GOV-ACT-001
Version: 1.0 — Founder Approved for Internal Governance Control
Prepared: 7 December 2026
Document owner: ALBUKHR Investment Limited — Core Project Governance
Scope: Seven ALBUKHR Core Project slots; current delivery scope is Mainnet only
Approval status: FOUNDER APPROVED — EFFECTIVE FOR INTERNAL GOVERNANCE CONTROL FROM 8 DECEMBER 2026
Effective date: 8 December 2026
Implementation authority: Governance policy adopted; production implementation remains subject to verified engineering, security and financial-control acceptance
Document-control notice. This Core Standard is approved by the Founder/Super Admin for internal governance control from 8 December 2026. It does not claim that technical gates, financial engines, reserve custody, security tests or production changes are complete. Existing working workflows remain protected until changes pass the release gates.
1. Purpose and governing rule
This Standard defines how an ALBUKHR Core Project progresses from its existing APPROVED project record through preparation, independent assessment, financial and technical readiness, final authorization and ACTIVE status for expressly approved capabilities.
The required lifecycle is:
APPROVED → PREPARATION & CONTROL REVIEWS → FINANCIAL / RISK / TECHNICAL READINESS → FINAL READINESS EVALUATION → SUPER ADMIN CONFIRMATION → ACTIVE
The Project Owner and project team supply accurate information and evidence. They are not expected to alter system policy, create Treasury or custody balances, manufacture payment evidence or bypass an Admin decision. Completing the preparation forms is not activation.
2. Applicability and protected scope
This Standard applies to the seven canonical Core Project records identified by the live Mainnet Core catalogue and slots 1–7. Before any operation, the backend must confirm the exact project ID, project code, project type, Core slot and network. Project name or code supplied by the browser is not sufficient identity proof.
This implementation package is Mainnet-only. It must not read, write, deploy to or test against the Testnet Supabase project or Testnet Render service. It must not create a new Supabase project, Render environment or Git branch. It must preserve existing Core, Internal and External project behavior and must not alter Dock Navigation.
The current Testnet Registry Sync behavior is deliberately preserved. No trigger or function related to that sync is in scope for this Standard.
3. Core lifecycle and status meaning
Stage
Required meaning
Result
APPROVED
The exact Core Project has passed the applicable Core administrative approval
Project may enter readiness workflow; no staking/investment authorization follows from approval alone
Preparation in progress
The project team completes the applicable eleven preparation sections and supplies version-linked evidence
No financial capability is enabled
Independent review
Required project-scoped reviewers approve the exact submitted versions and evidence
No activation until all other gates pass
Financial / Risk / Technical readiness
Authoritative backend evaluates the current source records, financial policy, custody, terms, disclosure, payment and technical controls
Blocked until every applicable blocker is resolved
Ready for final authorization
A current immutable readiness/activation snapshot records zero blockers for explicit capability scope
Awaiting final authorized Admin decision
ACTIVE
Authorized final activation is committed and audited for the exact project and capability scope
Only capabilities that also pass their own live server-side checks may operate
Restricted / Paused
A financial, risk, custody, reconciliation, technical or policy control requires a new activity restriction
Preserve existing valid records and user entitlements; block only affected new activity as policy requires
These are governance meanings, not a request to add database enum values. The live database status values and existing transitions must be preserved unless an exact additive migration is separately authorized.
4. Project preparation — eleven required sections
The current Mainnet Core Project Preparation Guide identifies the following eleven mandatory sections. The live form schema and server validation remain authoritative for exact fields and field-level validation.
#
Section
Minimum content and evidence expectation
1
Project Operating Model
Purpose, measurable objectives, products/services, customers, boundaries, delivery model, location/jurisdiction, team responsibilities, resources and dated milestones
2
Funding Plan
Currency, total capital requirement, capex/opex, itemized use of funds, deployment stages and capital sources; proposed amounts are not Treasury balances
3
Economic Model
Revenue streams, pricing/customer payment assumptions, fixed/variable/unit costs, periodic cash flow, break-even and base/downside/upside scenarios reconciled with the Funding Plan
4
Risk and Compliance
Structured risk register, likelihood, impact, mitigation owner, residual risk, applicable licences/permits/tax/regulatory obligations and preventive/detective/corrective controls
5
Investor Disclosure and Consent
Project and funding disclosure, material risks, liquidity/lock-up/maturity/early exit/withdrawal, fees/conflicts, complaints/escalation and exact investor disclosure/consent versions; no guaranteed-return claim
6
Technical and Operational Readiness
Architecture, integrations, authentication/access, data protection, monitoring, incidents, staffing/capacity, suppliers/fallback, continuity/backup/DR and test evidence/known defects
7
Treasury and Receiving Configuration
References to the existing approved global receiving-wallet registry and project Treasury configuration; payment matching and wallet-safety acknowledgement; never collect private keys or seed phrases
8
Project Liquidity Plan
Approved Treasury target reference, proposed PI liquidity stages, source/use, payment-proof and project-ledger reconciliation; explicitly separate project liquidity, RR, WLR and investor principal
9
Reward Reserve Readiness
Dedicated RR custody, access/separation, proposed source and approved reward-policy reference; owner declaration is not proof of eligible reserve assets
10
Withdrawal Liquidity Reserve Readiness
Dedicated WLR custody/restrictions, exposure methodology and proposed source; a plan or declaration is not proof of funded and eligible WLR
11
Staking Terms and Policy Readiness
Exact project term-version records, approved duration, reward model, payout timing, maturity/early-exit, and exact linked disclosure and consent versions; draft/approved is not necessarily published/effective
4.1 Immutable version and independent review controls
Each mandatory section must have a current version and a recorded lifecycle state.
A submitted version is treated as immutable. Changes requested by reviewers must be made through a new version; historical submitted/approved versions remain available for audit.
Required evidence must attach to the exact version it supports and point to a real object in the approved private evidence store.
Required reviewers must be authorized for the project and their authority category. They must review the exact version under review.
The submitter must not approve their own version. Where multiple authorities are required, distinct reviewers must satisfy the applicable separation rule.
Reviewer appointments and changes must use the existing governed appointment process. The Core UI must not grant authority merely because a role appears in the browser.
Missing evidence, invalid storage object, changed version, revoked reviewer, insufficient authentication assurance or incomplete required authority review is a blocker.
The current guide describes project-scoped Core Admin preparation, AAL2 access, independent review and Super Admin-only reviewer appointment controls. The implementation must preserve these existing boundaries.
5. Core activation gates
Every gate below must be assessed by authoritative Mainnet source records. The readiness engine must return explicit machine-readable blockers and human-readable explanations. A UI calculation or form checkbox cannot authorize activation.
Gate 1 — Canonical project identity and approval
Exact project exists in Mainnet.
project_type is core and Core slot is in the allowed 1–7 range.
Project ID, project code and slot match every linked preparation, treasury, term, payment and disclosure record.
Project status is approved at the time of final activation.
Approval decision is current, not revoked and traceable to an authorized actor.
Gate 2 — Preparation and governance evidence
All eleven mandatory sections exist for the same exact Mainnet Core Project.
Every mandatory section is approved on its current version.
Required reviewer authority and independence checks pass.
Required evidence is version-linked, privately stored and accessible; integrity claims are described accurately.
No unresolved reviewer comment, material conflict or mandatory governance finding remains open.
Gate 3 — Funding and economic readiness
Funding purpose, business stage, capital requirement and use of funds are coherent and evidenced.
Revenue/cost/cash-flow assumptions reconcile with the Funding Plan and are labelled as actuals or projections correctly.
Capital deployment stages, dependencies and accountable owners are clear.
Declared plans are not treated as settled cash, project Treasury, custody or investor principal.
Required Finance/Treasury review is recorded for the applicable project and versions.
Gate 4 — Risk and compliance readiness
Applicable risk dimensions and material exposures are documented and reviewed.
Risk category is assigned by the authorized Risk/Compliance and Governance process, not by Project Owner input.
Approved methodology version and decision reference are recorded.
Required mitigations, legal/regulatory applicability and disclosure are reviewed.
No blocking risk, compliance, identity or conflict-of-interest issue remains open.
Policy dependency: ALB-PMF-RSK-001 Risk Framework v1.0 is currently a Controlled Design Draft in the repository. Its draft risk bands or future thresholds must not be promoted into automated authorization logic. Until an authorized methodology and category assignment process are formally approved and effective, this gate remains blocked wherever a machine-evaluable category or threshold is required. No numerical score or threshold may be invented by Engineering.
Gate 5 — Treasury and global receiving wallet
Exactly one valid Mainnet project Treasury configuration exists for the Core Project where required.
The Treasury is in an allowed operational state and its wallet/receiver is aligned with the single active, independently verified Mainnet PI global receiving-wallet registry record required by the live financial control.
The authoritative project Treasury target is positive and matches the current approved readiness inputs.
Any treasury history or existing payment/ledger reference is reconciled before a receiver change.
Global wallet registry evidence, version, verification and activation references are current.
A configured address or project form reference does not prove custody, funding or control. Never put secrets or private wallet recovery material in project records.
Gate 6 — Project liquidity and payment reconciliation
The exact project liquidity target is drawn from the authoritative project Treasury record.
Verified eligible project liquidity meets the approved target for the activity being enabled.
Every contribution relied upon has authoritative Mainnet Pi payment verification, exact project/payer/amount/recipient/network binding and a valid settlement record.
Treasury and project liquidity ledger totals reconcile to authoritative evidence.
Pending, uncertain, duplicate, cancelled, wrong-recipient, wrong-network or unverified payments do not count as verified liquidity.
Project liquidity is not RR, WLR, Investor Principal or unrestricted owner-withdrawable cash.
Gate 7 — Reward Reserve (RR)
The approved ALB-FIN-GOV-SPEC-001 v1.0 is the governing baseline for RR. It requires a dedicated eligible reserve and a defensible liability denominator.
Eligible RR consists only of verified, settled Pi allocated to designated RR custody, available for reward obligations and not encumbered for unrelated liabilities.
Exclude pending/unconfirmed top-ups, projected receipts, principal/investment funds, unallocated general Treasury, frozen/inaccessible/pledged assets, already-paid rewards, duplicates and unverified balances.
Remaining committed reward obligations must be derived from valid accepted commitments and their exact term/rate records. Accrued unpaid reward and remaining contractual reward must not be counted twice.
Reserve Health is Verified Eligible Reward Reserve ÷ Remaining Committed Reward Obligations × 100.
A zero denominator is N/A, not 100%.
At 20% or below, the approved global standard requires a Warning notification. At 10% or below, it requires Critical/Locked state and blocking of new staking. Comparisons use the unrounded value.
Stale, unavailable or inconsistent reserve/custody/liability data fails closed for new commitments.
RR and WLR must remain separate fund classes and cannot offset each other.
Initial RR rule remains a release dependency. Approved v1.0 requires an initial reserve establishment/activation rule before first staking but does not by itself complete the proposed technical opening method. The v1.1 revision candidate contains a 100% actual contractual reward prefunding proposal, but required formal Finance/Treasury and other control-owner sign-offs remain outstanding. Do not claim that candidate-only detail is effective until approved. Core activation and first staking must remain blocked until the initial RR establishment rule, reward calculation formula, precision, opening evidence and Finance-approved golden test vectors are formally confirmed and implemented.
Gate 8 — Withdrawal Liquidity Reserve (WLR)
The approved global v1.0 policy requires independent, funded WLR for a project receiving staking capital and requires 100% coverage of the applicable Final Minimum WLR before staking activation.
The approved risk-based formula is:
Base Risk Reserve = Outstanding Investor Principal × Base Reserve Percentage
Stress Amount = Eligible Withdrawal Exposure × Risk-Category Stress Factor
Reserve Calculation Base = max(Base Risk Reserve, Stress Amount)
Safety Buffer = Reserve Calculation Base × Safety Buffer Percentage
Final Minimum WLR = Reserve Calculation Base + Safety Buffer
Risk category
Base reserve
Stress factor
Safety buffer
Low
15%
20%
5%
Medium
20%
30%
7.5%
High
30%
40%
10%
Controls:
Risk class must be assigned by the authorized ALBUKHR Risk/Governance authority; not by the Project Owner.
Eligible Withdrawal Exposure must be calculated from authoritative position and withdrawal sources under the exact approved policy definition. Do not double count an existing withdrawal request and its underlying principal.
WLR must be held as verified, settled, liquid Pi in approved dedicated custody. RR, project liquidity, unrelated project funds and unsettled or unverified amounts cannot satisfy WLR.
Verified WLR must be at least 100% of Final Minimum WLR for initial staking activation.
A shortfall below 100% pauses new staking. Reopening at 75% is not automatic; Treasury verification, Risk clearance and explicit Governance/Admin approval are required, followed by the approved staged restoration milestones.
Stale or inconsistent exposure, custody or ledger inputs fail closed.
The v1.1 revision candidate adds detailed technical clarifications to exposure and recovery behavior. Any detail that changes effective v1.0 must remain pending until the formal controlled revision is approved. Pi-specific amount quantum and reserve rounding evidence must be verified; Engineering must not assume decimal scale.
Gate 9 — Staking terms and policy acceptance readiness
At least one valid staking term must match the exact project ID and project code on Mainnet.
New offers use the approved duration catalogue: 30, 90, 180, 365, 730 or 1095 days.
Historical 60-day and 430-day records/positions must remain historical and must not be rewritten or bulk-converted.
A term must be approved, published and effective for the relevant date/time; approved-but-unpublished or expired terms do not satisfy this gate.
The term must bind its exact reward model, rate basis, calculation version, start/maturity, payout timing, principal handling, early-exit rules, fee rules and failure handling as required by the effective policy.
A term version must link to the exact disclosure and consent versions for that project.
Investor acceptance must bind the exact term and effective policy version/hash before a new commitment is accepted.
Gate 10 — Disclosure and consent
Complete project-specific investor disclosure is approved and published for the activity.
Exact disclosure and consent records exist for the same project and network, and their private storage objects exist and are accessible.
Disclosures accurately distinguish actuals from projections, identify material risks, state use of funds and explain applicable liquidity/withdrawal/lock-up/early-exit conditions.
No guaranteed return, ALBUKHR guarantee or unsupported commercial assurance is implied.
A changed material disclosure requires review and a new version; an existing investor's accepted disclosure/term snapshot must remain traceable.
Gate 11 — Technical and operational readiness
Mainnet identity and network isolation are enforced in every relevant gateway/RPC.
No Testnet payment, UID, wallet, balance, reserve or record can satisfy a Mainnet check.
Payment verification, admission, payment binding and settlement are consistent with the exact project, user, network, amount, recipient and term.
New staking admission and final stake settlement must both recheck the relevant RR/WLR, policy, custody and reconciliation conditions atomically. Passing the project activation check once must not create a permanent bypass for later commitments.
Server-side authorization and RLS/grants are verified; no browser-only role check or direct client status update is accepted.
Payment, payout and withdrawal capabilities must remain closed unless a supported, verified and separately authorized Mainnet rail exists for the relevant obligation. MAINNET_A2U_OFFICIALLY_SUPPORTED remains false unless official support and separate authorization are established. No fallback rail may be invented.
Monitoring, reconciliation, idempotency, concurrency protection, error handling and audit logging are operationally evidenced.
Gate 12 — Global policy and readiness snapshot integrity
Exact effective approved global financial policy revision and hash are recorded.
Each source record/version used by readiness has been checked for currentness.
The evaluation records the exact project identity, capability scope, policy references, gate results, blockers, evaluation time, evaluator and immutable hash.
Any source change after evaluation invalidates the readiness result and requires re-evaluation.
A zero-blocker readiness result is not final activation; it is only eligibility for final authorization.
6. Final activation authority
For the Mainnet Core path, final activation is reserved to an active Super Admin with the required AAL2/MFA assurance, verified server-side at the time of action.
Finance/Treasury, Risk/Compliance, Engineering/Security and other authorized reviewers retain their respective scoped review and approval duties. They do not gain final activation authority merely because they can access the lifecycle workspace.
The final activation action must:
lock/re-read the exact Core project and current activation-readiness record;
verify status remains approved and the exact Core identity/slot/network remains valid;
verify the snapshot is the latest required snapshot, its hash is correct, it has zero blockers and every approval/evidence reference remains current;
re-run or transactionally revalidate the authoritative gates needed to avoid a time-of-check/time-of-use gap;
verify the actor is an active authorized Super Admin with required authentication assurance;
atomically perform only the authorized lifecycle status transition and its audit event;
record project, actor, authority, reason, snapshot ID/hash, policy versions, request/idempotency reference and timestamp.
No activation action may create a payment, settle a payment, move custody, create a reserve balance, alter an investor stake, rewrite terms, or change a ledger balance.
7. Capability-specific restrictions after activation
ACTIVE is not a universal financial permission. Each of the following still requires its own live checks:
project liquidity contributions;
investor staking/admission;
payment approval/completion and settlement;
reward accrual and payout;
withdrawal request, eligibility, reservation and settlement;
owner liquidity access;
any Treasury or custody movement.
A project can remain visible/active for one capability while another capability is restricted, if the approved project policy and server-side implementation support that precise scope. Otherwise the affected activity must remain blocked.
8. Post-activation monitoring
At minimum, monitor RR health, WLR coverage, designated custody evidence, ledger reconciliation, project Treasury, global receiving wallet alignment, payment anomalies, published term validity, disclosure versions, risk conditions, reviewer/role changes, security events and material project changes.
Mandatory approved baseline actions include:
RR ≤20%: warning notification.
RR ≤10%: critical lock preventing new staking.
RR data stale/unavailable/inconsistent: fail closed for new commitments.
WLR below 100% of Final Minimum WLR: pause new staking.
WLR recovery/reopening: no automatic reopening; require the policy's verification, risk clearance and explicit governance authorization.
Existing valid stakes, accepted terms, financial history and valid withdrawal rights must not be erased or silently rewritten by a restriction.
9. Current implementation findings that this Standard must close
These are design/implementation findings from the read-only audit baseline and must be rechecked against the live Mainnet catalog before implementation:
The existing albukhr_security.activate_core_project(p_project_id, p_reason) checks a narrower subset of Core activation conditions and does not bind final activation to a complete current activation-readiness snapshot/hash.
The existing get_core_project_lifecycle_workspace() exposes simplified Treasury, verified-liquidity and effective-term flags; those flags are not a complete activation assessment.
The existing evaluate_core_project_readiness_snapshot() writes a pre-liquidity snapshot as blocked / authorizes_liquidity=false unconditionally, while assert_core_project_liquidity_readiness_snapshot_v1() expects a ready_for_liquidity / true snapshot for liquidity authorization. These are incompatible contracts; do not weaken the snapshot constraint or call the evaluator in production just to test it.
The pre-liquidity snapshot is a separate liquidity authorization concept and must not be overloaded into the final project activation snapshot.
The live Core stake-admission reservation checks project identity/status, current term, policy acceptance and intent, but the reviewed contract did not establish complete RR/WLR and canonical settlement-ledger checks. The final stake writer must not bypass the eventual authoritative financial gate.
Core RR/WLR custody rows, obligations, journal/reconciliation objects and golden vectors must be verified from the current schema. A custody account alone is not proof that an authoritative RR/WLR calculator exists.
The existing Testnet Registry Sync trigger/function remains untouched under this Standard and current scope.
No source-code or database change is authorized by this findings section. Each finding needs exact live confirmation, dependency/caller mapping, a minimal additive design and controlled validation.
10. Required implementation architecture (target contract, not live declaration)
The following capabilities are required by the target design. Names shown here are conceptual; they must not be mistaken for live Supabase RPCs or database objects.
Read-only Core activation workspace: returns exact project identity, capability scope, current gates, blockers, current approval lineage, policy versions and freshness.
Final activation readiness evaluator: callable only by the authorized Super Admin path; writes a separate immutable activation snapshot and append-only event; never changes project status or financial balances.
Final activation RPC: accepts project ID, activation snapshot ID/hash, reason and idempotency/request ID; revalidates every authoritative gate; atomically transitions approved → active and records the audit trail.
Core liquidity readiness: remains a separate pre-liquidity authorization decision. Do not add ready_for_activation to the existing pre-liquidity snapshot state constraint.
Core stake admission / settlement: checks the approved terms and acceptance, RR/WLR, current policy, custody, funding and reconciliation atomically before creating/activating a stake.
Legacy activation contract: no snapshot-free bypass may remain after a safe caller cutover. Deprecation/revocation requires complete caller inventory, compatibility tests and a separately approved migration.
The exact RPC signatures, schema and implementation sequence must be frozen through an implementation design and reviewed against the current live catalog before any migration is written.
11. Acceptance test matrix
All tests below use synthetic fixtures or a safe offline/mocked test harness. They must not create real Mainnet payments, stakes, withdrawals, custody movements or reserve balances.
Test ID
Scenario
Expected result
CORE-ACT-001
Non-Core project, wrong network or slot outside 1–7
Blocked
CORE-ACT-002
Project not approved at final activation
Blocked
CORE-ACT-003
One mandatory preparation section missing
Blocked with section code
CORE-ACT-004
Section not approved on current version
Blocked
CORE-ACT-005
Submitter attempts own approval
Rejected and audited
CORE-ACT-006
Required independent authority missing or duplicated reviewer identity
Blocked
CORE-ACT-007
Evidence object absent, private bucket wrong, or metadata mismatch
Blocked
CORE-ACT-008
Funding plan/economic assumptions do not reconcile
Blocked for required financial review
CORE-ACT-009
No approved risk methodology/category or unresolved blocker
Blocked; no default low-risk inference
CORE-ACT-010
Missing/duplicate Treasury or receiver mismatch
Blocked
CORE-ACT-011
Global receiving wallet missing, inactive, unverified or duplicate
Blocked
CORE-ACT-012
Verified eligible project liquidity below approved target
Blocked
CORE-ACT-013
Payment uncertain, wrong recipient, wrong amount or wrong network
Excluded from verified liquidity; blocked
CORE-ACT-014
RR custody unverified or obligation denominator stale
Blocked
CORE-ACT-015
RR denominator zero
Health reported N/A, not 100%; initial staking follows approved opening rule only
CORE-ACT-016
RR health at/below 10%
New staking locked
CORE-ACT-017
Initial RR establishment rule or approved golden vectors absent
Blocked
CORE-ACT-018
WLR coverage below 100%
New staking blocked
CORE-ACT-019
RR assets counted as WLR or vice versa
Rejected; class segregation invariant fails
CORE-ACT-020
Exposure double counts request and underlying principal
Test fails; calculation rejected
CORE-ACT-021
Term duration is legacy 60/430 for new offer
Rejected for new offer; historical record unchanged
CORE-ACT-022
Term approved but unpublished/ineffective
Blocked
CORE-ACT-023
Disclosure or consent version/file missing or wrong project
Blocked
CORE-ACT-024
Pi payout capability has no supported and authorized Mainnet rail
Affected payout/staking capability remains blocked
CORE-ACT-025
Snapshot source changes after evaluation
Snapshot becomes stale; re-evaluation required
CORE-ACT-026
Snapshot hash mismatch or blocker count non-zero
Final activation rejected
CORE-ACT-027
Approval Admin or Finance Admin attempts final activation
Denied
CORE-ACT-028
Active Super Admin with insufficient authentication assurance
Denied
CORE-ACT-029
Active Super Admin confirms current zero-blocker snapshot
Status transition and audit event succeed; no financial write occurs
CORE-ACT-030
Same request ID replayed with same intent
Idempotent replay; no duplicate transition
CORE-ACT-031
Same request ID replayed with altered project/snapshot/hash
Rejected
CORE-ACT-032
Concurrent activation/evaluation attempts
Serialized; no conflicting final state
CORE-ACT-033
New stake admission after project activation when RR/WLR has deteriorated
Admission blocked by live capability gate
CORE-ACT-034
Existing user terms/positions during new policy publication
Historical accepted records remain unchanged
CORE-ACT-035
Regression of Treasury, preparation, payment, Internal or External workflows
No regression in unaffected paths
CORE-ACT-036
Testnet Registry Sync behavior
Existing behavior remains unchanged
CORE-ACT-037
Dock Navigation
No changes
12. Release and rollout sequence
Freeze this Core control contract and confirm the effective approved source policies.
Re-inventory current Mainnet schema, functions, grants, triggers, caller paths and data before drafting migrations.
Resolve formal Finance/Treasury, Risk/Compliance, Governance and Engineering/Security dependencies for RR, WLR, risk methodology, reward calculation, amount precision and Mainnet payout capability.
Repair and test the existing pre-liquidity evaluator/assertion as a distinct control; preserve its state constraint and existing callers.
Design and test the separate activation snapshot, read-only workspace, evaluator and final activation contract.
Add the RR/WLR and settlement gates to the authoritative Core stake admission/settlement path before enabling new commitments.
Update the Admin UI to show complete blockers, a separate final readiness evaluation and a Super Admin-only confirmation path. Keep preparation UI and Dock Navigation intact.
Run synthetic negative/positive, replay, stale-data, concurrency, security and rollback tests without real financial activity.
Deploy only after separately approved change authority and acceptance evidence. Verify Mainnet read-only after release.
No step in this sequence authorizes a new Supabase project, new Render environment, new branch, Testnet change, real Pi transaction, custody transfer, live stake or payout.
13. Operational acceptance criteria
The Core activation program is complete only when:
every mandatory gate has an approved policy source and one authoritative backend source;
no material gate is evaluated only by frontend code;
final activation is bound to a current immutable snapshot/hash and active Super Admin authority;
RR, WLR, project liquidity, investor principal, Treasury and custody are segregated and reconciled;
new stake admission and settlement enforce current RR/WLR and all relevant policy gates atomically;
the old pre-liquidity snapshot contract remains separate and internally consistent;
all required acceptance tests pass with evidence;
unaffected Core, Internal, External, payments, admin and navigation workflows pass regression;
production changes have an approved migration, compatibility and rollback record;
no unsupported payment rail or unapproved policy assumption is represented as operational.
14. Approval record
Policy adoption decision: Approved by the Founder/Super Admin on 8 December 2026. No additional internal signature is required for adoption of this Core governance standard under the approving authority stated in the signed record below.
Operational assurance: Finance/Treasury, Risk/Compliance and Engineering/Security must still provide verifiable evidence for reserve calculations, custody, accounting, security, RPC enforcement and acceptance tests before the corresponding capabilities can be released. The Founder approval does not deem these controls passed.
Final activation authority: active Super Admin with required AAL2/MFA and server-side validation, using the approved final activation contract. Approval outcome: Founder approved for internal governance control. Effective date: 8 December 2026. Approved file hash: See the package SHA-256 manifest.
15. References
ALB-FIN-GOV-SPEC-001 — Approved Global Financial Governance and Financial Integrity Standard v1.0, 25 November 2026.
albukhr-admin/core-project-preparation-guide.html — current Core Project Preparation Guide (eleven required sections and preparation/review workflow).
albukhr-admin/admin-core-project-preparation.html and js/admin-core-project-preparation.js — current Core preparation UI and caller reference; preserve until audited changes are approved.
albukhr-admin/admin-core-lifecycle.html — current Core lifecycle UI; existing simplified activation flow must not be treated as the final approved target.
albukhr-api/src/core-liquidity-readiness.js and src/core-liquidity-gateway.js — current Core liquidity preflight caller contracts; preserve and adapt only after caller analysis.
ALB-FIN-GOV-F4-003, ALB-FIN-GOV-F4-004, ALB-FIN-GOV-F4-005 — controlled target architecture/contracts/planning; target RPCs are not live by virtue of being documented.
ALBUKHR_PROJECT_RISK_FRAMEWORK_V1.md, ALBUKHR_LIQUIDITY_AND_TREASURY_FRAMEWORK_V1.md, ALBUKHR_PROJECT_MARKET_ACTIVATION_STANDARD_V1.md — current controlled design documents; formal approval required before use as new policy.
16. Change history
Version
Date
Change
Status
1.0
8 Dec 2026
Core governance and activation standard finalized and adopted by Founder/Super Admin
Approved for internal governance control; technical readiness gates remain
Founder / Super Admin Approval Record
Decision: APPROVED FOR ALBUKHR INTERNAL GOVERNANCE CONTROL Approving authority: Buhari Saidu — Founder, Super Admin and Funder, ALBUKHR Investment Limited Approval date: 8 December 2026 Approval basis: The Founder expressly instructed that the original handwritten signature image already held in the ALBUKHR application repository be used as the approval mark for this governance document family.
�
Signature source: images/signature/file_00000000a0b48210894526c62757a678.png in MuhmdBuharisaeed/albukhr-app (whitepaper.html identifies the signatory as Buhari Saidu, Founder). The signature image is referenced from the repository; this package does not alter the Whitepaper's own Draft for Review / signature-pending designation.
Approval scope and limits: This approval adopts the governance rules, project-class boundaries, decision rights and internal control requirements stated in this document, subject to applicable law and binding Pi Network/platform rules. It does not certify that a database control, API, payment rail, custody balance, reserve calculation, security test, regulatory licence, KYB status, Pi Network approval or production deployment exists or has passed verification. A control remains NOT_VERIFIED until supported by reproducible evidence. No financial transaction or custody movement is authorized by this document.
Integrity: The final file hash is recorded in the package manifest after the files are frozen. Any later edit requires a new version and approval record.
