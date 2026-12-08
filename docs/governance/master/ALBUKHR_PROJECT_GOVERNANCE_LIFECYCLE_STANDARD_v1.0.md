ALBUKHR PROJECT GOVERNANCE & LIFECYCLE STANDARD
Document ID: ALB-PGM-GOV-001
Version: 1.0 — Founder Approved for Internal Governance Control
Prepared: 7 December 2026
Document owner: ALBUKHR Investment Limited — Project Governance
Scope: Core Projects, Internal Projects and External Projects
Network model: Network-aware; Mainnet and Testnet remain strictly isolated
Approval status: FOUNDER APPROVED — EFFECTIVE FOR INTERNAL GOVERNANCE CONTROL FROM 8 DECEMBER 2026
Effective date: 8 December 2026
Implementation authority: Governance policy adopted; technical implementation remains separately gated by the release controls in this Standard
Document-control notice. This Standard is approved by the Founder/Super Admin for internal ALBUKHR governance control from 8 December 2026. Approval adopts the governance rules; it does not claim technical implementation, legal/regulatory clearance, platform endorsement, completed tests, or authorize financial execution, custody movement or deployment.
1. Purpose
This Standard establishes one authoritative governance framework for the lifecycle of ALBUKHR projects. It defines the common control principles, document hierarchy, decision rights, evidence requirements, approval discipline, project-state semantics, activation authorization, monitoring, change control and preservation obligations that apply across the ecosystem.
The Standard is intended to reduce duplicated rules and conflicting instructions while preserving the distinct operating models of Core, Internal and External Projects.
It establishes one common governance language, not one generic project workflow. Each project class must have its own approved lifecycle and activation standard that implements this master framework without erasing its project-specific controls.
2. Scope and applicability
This Standard applies to:
Core Projects: ALBUKHR-controlled foundational projects governed through the Core lifecycle.
Internal Projects: projects originating from or operated within ALBUKHR's internal/contributor structure, with their own contributor eligibility, internal review, ownership and funding controls.
External Projects: independently submitted or owned projects accepted into the ALBUKHR ecosystem through the external application, due-diligence and owner-governance process.
The financial controls in the approved Global Financial Governance Standard apply according to the financial activities actually enabled by a project. A control that genuinely does not apply must be recorded as NOT_APPLICABLE with a reason and approval; it must not be silently waived.
This Standard applies to every supported network, but records, identities, wallets, payment references, custody, reserves, treasury balances and ledgers must remain network-specific. The current implementation work described in the accompanying Core standard is Mainnet-only. It does not authorize Testnet changes.
3. Authority hierarchy and document precedence
The following precedence must be used when interpreting ALBUKHR project rules:
Applicable law, regulatory requirements and binding platform/developer terms, as reviewed by the appropriately qualified authority.
Effective, formally approved ALBUKHR governance decisions and policy standards.
The approved project-class standard (Core, Internal or External) and its approved activity-specific addenda.
Approved procedures, SOPs, forms, user guides and evidence catalogues.
Technical specifications, API/RPC contracts, database schemas and implementation notes.
Dashboards, UI labels, help text and informal communications.
A lower-level document, form, UI or API must not override a higher-level approved policy. Where documents conflict, the affected decision must be held, the conflict recorded, and the authorized document owner must resolve it through formal change control. Engineering must not silently select whichever interpretation is easiest to implement.
3.1 Current controlled source register
The following status distinctions are material and must be retained until formally changed:
Source
Current status observed
Permitted use under this package
ALB-FIN-GOV-SPEC-001, Global Financial Governance and Financial Integrity Standard v1.0, 25 Nov 2026
Approved Global Standard
Existing binding global financial-control baseline. This master standard does not replace it.
ALB-FIN-GOV-SPEC-001 v1.1 revision candidate
Project Owner-accepted design candidate; formal Finance/Treasury, Risk/Compliance and Governance sign-offs remain required
Trace proposed changes only; do not treat candidate-only changes as effective.
ALB-FIN-GOV-F4-003 v1.0, Policy-to-Schema/API Specification
Controlled design specification; implementation authority not granted
Design and traceability reference only.
ALB-FIN-GOV-F4-004 v1.0, Detailed RPC/API Contract Freeze
Controlled technical specification; formal sign-offs and implementation remain pending
Compatibility and target-contract reference only. Target RPCs are not live merely because named.
ALB-FIN-GOV-F4-005 v1.0, Migration and Cutover Plan
Proposal for review; no implementation authority
Dependency and sequencing reference only.
ALB-MAINNET-MIG-001 v1.1, Master Mainnet Migration & Implementation Control Plan
Consolidated revision candidate; formal authorization pending
Preservation-first Mainnet migration reference; not an approval substitute.
ALB-PMF-RSK-001, Project Risk Framework v1.0
Controlled Design Draft in repository
Design reference only until formally approved.
ALB-PMF-LTF-001, Liquidity & Treasury Framework v1.0
Controlled Design Draft in repository
Design reference only except where its rule is already established by the approved Global Financial Governance Standard.
ALB-PMF-PMA-001, Project Market Activation Standard v1.0
Controlled Design Draft in repository
Design reference only; this package proposes the controlled governance route for formal approval.
Core Project Preparation Guide
Operational user guidance for the current Mainnet Core preparation workspace
User guidance; not a substitute for server-side readiness authorization.
External Project Administration SOP v1.0
Approved SOP for External Project administration
Applies only within its stated administrative scope; it does not certify backend enforcement or activate an External Project.
Internal Project Funding & Liquidity Policy v1.0
Draft in repository
Design reference only until formally approved.
The controlled document register must be updated whenever any source changes status, revision, effective date or owner.
4. Normative language
The terms MUST, MUST NOT, SHOULD, SHOULD NOT and MAY are used as follows:
MUST / MUST NOT: mandatory control requirement.
SHOULD / SHOULD NOT: expected control; deviation requires a recorded rationale and approval by the appropriate authority.
MAY: permitted option where the relevant project-class standard allows it.
An implementation note or example is not a policy requirement unless adopted by an effective approved document.
5. Common governance principles
Every ALBUKHR project lifecycle MUST observe these principles:
Approval is not activation. Administrative or application approval does not itself authorize staking, investment, funding, withdrawals or any other financial capability.
Activity-specific eligibility. ACTIVE must identify the capabilities enabled. A project status must never be used as a universal permission to perform every financial operation.
Evidence before assertion. A form declaration, owner statement, screenshot, UI badge or user-supplied value is not, by itself, proof of payment, custody, liquidity, ownership, legal authority or settlement.
Server-side authority. Identity, role, project scope, network, financial eligibility, reserve calculations, payment verification and lifecycle transitions must be enforced by trusted backend/database controls, not by a browser-only decision.
Segregation of duties. Proposal, review, verification, approval, custody execution and final activation must be separated where the approved control model requires separation. A submitter must not approve their own submission.
Project-class separation. Core, Internal and External workflows remain distinct. Do not copy a control from one class into another without a documented applicability assessment.
Network isolation. Mainnet and Testnet do not share identities, payments, wallet records, treasury, custody, reserves, financial history or ledger entries.
Immutable history. Approved records, accepted terms, evidence lineage, financial journals and decision history must remain auditable. Corrections use controlled versioning or compensating records, not silent overwrites.
Fail closed. Missing, stale, contradictory, unverified or unavailable data must block the operation that depends on it.
Preservation first. Existing working features and valid historical records are preserved unless a reproducible finding demonstrates that a scoped correction is necessary.
6. Project lifecycle model
The following is the conceptual governance lifecycle. It does not declare that every state already exists in every database enum, table or UI. Before implementation, each project-class standard must map these concepts to the current live schema and APIs. No production enum or status field may be changed merely to match this diagram.
DRAFT / SUBMITTED → UNDER_REVIEW → APPROVED → READINESS_IN_PROGRESS → READY_FOR_FINAL_AUTHORIZATION → ACTIVE
Operational controls may additionally move an affected capability or project into RESTRICTED, PAUSED or SUSPENDED, subject to the applicable approved policy and due process. Rejected, withdrawn, superseded and archived records must retain their audit history.
6.1 Meaning of lifecycle stages
Conceptual stage
Meaning
Does it permit new investment/staking?
Draft / Submitted
Project information has been prepared or submitted
No
Under Review
Applicable reviewers are assessing the submission
No
Approved
Applicable project-class approval decision has been recorded
No, not by this fact alone
Readiness in Progress
Project-specific operational, risk, financial, disclosure and technical controls are being satisfied
No
Ready for Final Authorization
Server-side evaluation finds all applicable activation gates satisfied for the specified capabilities
No; final authorized confirmation is still required
Active
Final authorized activation has been recorded for the explicit capability scope
Only the capabilities independently passing their live server-side checks
Restricted / Paused / Suspended
One or more capabilities are limited or disabled due to a recorded control condition
Only capabilities that remain explicitly permitted by the applicable policy and backend checks
6.2 Activation is not a permanent waiver
Activation is a time-bound decision based on a specific set of evidence, policy versions and readiness results. Ongoing controls may restrict new activity while preserving existing valid positions, contractual entitlements, financial history and withdrawal rights, subject to applicable terms and law.
7. Distinct project-class governance
7.1 Core Projects
Core Projects use the ALBUKHR-controlled Core lifecycle. Their approved project identity, Core slot, Mainnet scope, preparation sections, reviewer lineage, Treasury, global receiving wallet, project liquidity, RR, WLR, Risk/Compliance, staking terms, disclosures, technical gates and final activation authority are governed by the Core Project Governance & Activation Standard.
Core activation must not be reduced to a generic APPROVED → ACTIVE button. The Core final authorization must be a server-authoritative decision tied to a current readiness record and immutable evidence/version references.
7.2 Internal Projects
Internal Projects retain their contributor/internal provenance and their own eligibility, submission, review, owner/contributor authority, internal investment and treasury workflows. Their activation standard must define:
contributor and project eligibility;
internal project identity and ownership linkage;
independent review and approval responsibilities;
internal Treasury and liquidity requirements;
terms, disclosure and consent requirements;
risk and financial controls applicable to the enabled activity;
final activation and post-activation monitoring.
Core assumptions must not be transplanted into Internal Projects without an explicit internal-project applicability decision.
7.3 External Projects
External Projects retain the application-based lifecycle and external ownership controls. Their activation standard must address, as applicable:
application completeness and applicant identity;
legal entity, ownership and authorized representative verification;
due diligence, beneficial ownership and conflict checks;
project team, business evidence and operational assessment;
independent Risk/Compliance assessment;
funding model, investor disclosure and use-of-funds controls;
custody/escrow and segregation where ALBUKHR handles or controls funds;
terms, consent, publication and funding readiness;
the designated final activation authority.
External application approval, marketplace publication, funding approval and operational activation are separate decisions. The approved External Project Administration SOP governs only its stated administrative process and does not remove the need for server-side enforcement.
8. Roles, authority and separation of duties
The following are governance responsibilities. They do not automatically create new application roles or database privileges. The live role catalogue, project scope and server-side grants must be audited before implementation.
Control responsibility
Core duties
Prohibited combination / restriction
Project Owner / Sponsor
Supplies accurate project information, evidence and change requests
Cannot self-approve mandatory independent reviews or certify their own custody evidence
Project Admin / Preparer
Maintains assigned project preparation records and responds to review comments
Cannot expand their assigned project scope or override reviewer decisions
Finance / Treasury Reviewer
Reviews funding, financial assumptions, Treasury, custody, reserves, payment/ledger reconciliation
Cannot independently waive risk or governance approval requirements
Risk / Compliance Reviewer
Assesses risk dimensions, risk classification, material risks, mitigation and holds
Cannot self-assign a low-risk class or execute financial payouts
Engineering / Security Reviewer
Assesses technical readiness, access controls, payment paths, security and operational evidence
Cannot approve a financial or risk exception solely because it is technically deployable
Legal / Regulatory Reviewer
Reviews legal structure, disclosures, permissions and regulatory dependencies where required
Must not be represented as having approved matters not within their mandate
Authorized Governance
Approves policies, controlled exceptions, delegated authority and effective revisions
Must not approve without the required evidence and control-owner reviews
Final Activation Authority
Performs the project-class-specific final activation decision after all gates pass
Cannot bypass missing gates or rely on UI-only readiness
Independent Reviewer
Verifies the evidence and decision trail independently
Must not be the preparer/submitter of the same item
Custody Signer
Executes authorized transfers under the approved custody controls
Must not create and approve the entitlement alone
Every privileged decision must be validated server-side against active identity, active role assignment, project scope and required authentication assurance (including AAL2/MFA where required). UI role visibility is not an authorization control.
9. Evidence and record requirements
Each material requirement must have a traceable record containing, where applicable:
canonical project ID, project type and network;
requirement/control ID and current policy version;
evidence reference, owner, source, storage location and timestamp;
file/object metadata and integrity reference;
version submitted and version reviewed;
reviewer identity, authority, assurance level, decision, rationale and time;
approval/authorization record and effective period;
machine-evaluation result, blockers and snapshot/hash where applicable.
Private evidence must use the approved private storage and access-control model. A client-supplied file hash must not be described as independently server-recomputed unless the system actually recomputes the bytes. Evidence must not contain passwords, seed phrases, private keys, recovery phrases or unnecessary personal data.
A missing evidence object, broken storage reference, changed version, inactive reviewer, self-review, conflicting source or stale record is a blocker for the decision that depends on it.
10. Global financial governance
ALB-FIN-GOV-SPEC-001 v1.0 remains the approved global financial baseline for Core, Internal and External Projects. This Standard incorporates its control principles by reference and does not silently rewrite it.
At minimum, where the financial activity is enabled:
Investor Principal, Reward Reserve, Withdrawal Liquidity Reserve, Operating Capital, General Treasury, Escrow/Restricted Funds and Fee Revenue must remain segregated as required by the approved policy.
Only eligible, verified and settled custody assets may qualify for the relevant reserve.
Balances must be derived from authoritative accounting, custody and settlement records, not UI totals or owner declarations.
Financial history must be append-only or corrected through authorized compensating records.
Idempotency, concurrency control and atomicity must prevent duplicate commitments, allocations, payouts and settlements.
Network and project boundaries must be enforced at every financial operation.
Any policy candidate or user-accepted design that has not completed required formal approvals must remain non-effective.
11. Risk and compliance governance
Risk assessment is multidimensional. A single unexplained score or colour label is insufficient. Project-specific risk categories, scoring methodology, material thresholds, stress assumptions, recovery conditions and escalation rules must be documented in an approved and versioned Risk Standard before automation uses them as authorization criteria.
Risk category assignment belongs to the authorized Risk/Compliance and Governance control process, not the Project Owner or a user-entered form field. A project is blocked from the relevant activity where a mandatory risk methodology is not approved, a required assessment is missing, a material risk is unresolved, or the data is stale/unavailable.
Until the Risk Framework and any relevant methodology have formal approval, implementation must not invent numerical score thresholds or infer a risk category from narrative text.
12. Disclosure, terms and investor consent
For each enabled activity, the project must have the applicable approved, published and effective disclosure and contract versions. Investor acceptance must identify the exact project, network, term/version, disclosure, consent and policy hash required by the governing contract.
A new term or disclosure version must not silently rewrite an existing investor position. Historical terms, accepted snapshots and valid entitlements remain auditable. Publication, investor consent and financial eligibility are distinct checks.
13. Technical and operational readiness
Before activation of a capability, the project-class standard must require evidence that:
the trusted API and database enforce project type, project ID and network;
the payment flow validates the correct payer, recipient, amount, network and authoritative payment result;
no browser-supplied identity, wallet, balance, reserve state or payment status is treated as authoritative;
exact role/grant/RLS boundaries are verified;
the capability's server-side gates are active on every relevant entry point;
operational monitoring, audit events, failure handling and incident escalation exist;
no unresolved critical defect makes the capability unsafe.
A technical design target or proposed RPC is not a live contract until verified in the deployed system.
14. Final authorization and audit
Final authorization must be a separate, explicit and auditable decision. It must record:
exact project identity and network;
approved project-class and activity scope;
current readiness record/snapshot and integrity hash where used;
policy/document revisions and effective dates;
all required control-owner approvals;
final actor, active authority, authentication assurance, rationale and request/idempotency reference;
decision time and resulting authoritative state.
Final authorization must be rejected where the project identity changed, a source version became stale, a blocker appeared, an approval was revoked, the readiness record is not the latest required record, or the final actor lacks authority.
15. Post-activation monitoring and intervention
Monitoring must cover only the activities and risks applicable to the project. It must include, where relevant:
financial reserve/coverage and custody reconciliation;
payment and settlement reconciliation;
staking/investment eligibility and contract publication;
disclosure and material project changes;
risk events, regulatory status and conflicts;
security incidents, API failures and access changes;
overdue evidence, review or recovery milestones.
When a control is breached, the system must restrict the affected new activity according to the approved policy. It must not erase or silently alter existing financial records or accepted user positions. Any emergency action must use a separately authorized, recorded emergency-control process.
16. Change control and preservation-first requirements
No project standard may authorize broad or opportunistic changes to an existing working subsystem.
Before any production change, the change record must identify:
exact finding and reproducible evidence;
affected repository files, database objects, triggers, RPC signatures, routes and callers;
current behavior and required behavior;
Core, Internal and External impact assessment;
Mainnet/Testnet isolation impact;
backward compatibility and rollback strategy;
synthetic/isolated test evidence and regression results;
authorized change decision, deployment conditions and post-change checks.
Preserve by default: working project workflows, payment routes, treasury controls, RLS/grants, admin roles, audit history, route contracts, user experiences and Dock Navigation. Change only the smallest component justified by the finding. Do not create a new Supabase project, Render environment, Git branch or alternate Mainnet financial ledger as an assumed prerequisite. Do not use Testnet as a substitute for Mainnet migration.
The existing Mainnet Testnet Registry Sync behavior is preserved. It must not be removed or altered without a separate reproducible finding, impact analysis and explicit scoped change approval.
17. Validation and release gates
A project-class standard is not implementation proof. Before a controlled implementation release:
every gate must map to a live authoritative source;
every required RPC/API caller must be inventoried;
every permission and RLS/grant boundary must be verified;
synthetic positive, negative, stale-data, replay, concurrency and rollback tests must pass;
live financial data must not be used as a test fixture;
no real Pi payment, settlement, stake, withdrawal, reserve transfer or payout may be used for smoke testing without a separate explicit authorization;
all capability paths must be checked, not just the Admin button;
a post-release read-only verification and audit evidence pack must be completed.
Where a safe isolated test method cannot be established without creating infrastructure that is prohibited by the current project constraints, the production migration must remain blocked until an approved safe test plan exists. Do not improvise by testing against live Mainnet records.
18. Exceptions and non-applicability
An exception must identify the control, project, network, capability, business rationale, risk, compensating controls, owner, duration, approving authorities and review date. No exception may waive a binding law/platform term or a non-waivable control in the approved Global Financial Governance Standard. Exceptions expire and must be re-reviewed.
19. Controlled document management
Every controlled standard must contain:
unique Document ID;
title, owner, version, issue date and status;
scope and precedence;
approval authorities and approval record;
effective date and review date;
source references and change history;
supersedes/superseded-by relationship;
implementation authority statement.
The controlled document register is the single index of current versions. A document file in GitHub is not itself proof of formal approval. Its approval status must agree with the signed governance record. The approved version must be immutable; revisions create a new version and retain the superseded version.
20. Approval record
Policy adoption decision: Approved by the Founder/Super Admin on 8 December 2026. No additional internal signature is required for adoption of this governance standard under the approving authority stated in the signed record below.
Operational assurance: Finance/Treasury, Risk/Compliance and Engineering/Security must still provide the evidence assigned to their controls before the corresponding financial or technical capability can be released. These are readiness and assurance requirements, not additional signatures needed to adopt this internal policy.
Approval outcome: Founder approved for internal governance control. Effective date: 8 December 2026. Approved file hash: See the package SHA-256 manifest.
21. References
ALB-FIN-GOV-SPEC-001 — Approved Global Financial Governance and Financial Integrity Standard v1.0, 25 November 2026.
ALBUKHR_PROJECT_MARKET_ACTIVATION_STANDARD_V1.md — controlled design draft; reference only pending approval.
ALBUKHR_PROJECT_RISK_FRAMEWORK_V1.md — controlled design draft; reference only pending approval.
ALBUKHR_LIQUIDITY_AND_TREASURY_FRAMEWORK_V1.md — controlled design draft, except where superseded by effective approved financial policy.
ALBUKHR_PROJECT_DISCLOSURE_STANDARD_V1.md — verify its current controlled status before treating as policy.
ALB-FIN-GOV-F4-003, ALB-FIN-GOV-F4-004, ALB-FIN-GOV-F4-005 — controlled technical design/contract/planning specifications; no implementation authority by themselves.
ALB-MAINNET-MIG-001 v1.1 — preservation-first Mainnet migration control plan; consolidated revision candidate.
ALBUKHR External Project Administration SOP v1.0 — approved SOP with its stated External Admin scope only.
22. Change history
Version
Date
Change
Status
1.0
8 Dec 2026
Master governance framework finalized and adopted by Founder/Super Admin
Approved for internal governance control; technical implementation separately gated
Founder / Super Admin Approval Record
Decision: APPROVED FOR ALBUKHR INTERNAL GOVERNANCE CONTROL Approving authority: Buhari Saidu — Founder, Super Admin and Funder, ALBUKHR Investment Limited Approval date: 8 December 2026 Approval basis: The Founder expressly instructed that the original handwritten signature image already held in the ALBUKHR application repository be used as the approval mark for this governance document family.
�
Signature source: images/signature/file_00000000a0b48210894526c62757a678.png in MuhmdBuharisaeed/albukhr-app (whitepaper.html identifies the signatory as Buhari Saidu, Founder). The signature image is referenced from the repository; this package does not alter the Whitepaper's own Draft for Review / signature-pending designation.
Approval scope and limits: This approval adopts the governance rules, project-class boundaries, decision rights and internal control requirements stated in this document, subject to applicable law and binding Pi Network/platform rules. It does not certify that a database control, API, payment rail, custody balance, reserve calculation, security test, regulatory licence, KYB status, Pi Network approval or production deployment exists or has passed verification. A control remains NOT_VERIFIED until supported by reproducible evidence. No financial transaction or custody movement is authorized by this document.
Integrity: The final file hash is recorded in the package manifest after the files are frozen. Any later edit requires a new version and approval record.
