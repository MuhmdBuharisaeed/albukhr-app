ALBUKHR INTERNAL PROJECT GOVERNANCE & ACTIVATION STANDARD
Document ID: ALB-INT-GOV-ACT-001
Version: 1.0 — Founder Approved for Internal Governance Control
Prepared / effective: 8 December 2026
Owner: ALBUKHR Investment Limited — Internal Projects Governance
Scope: Internal projects originated, sponsored, staffed or operated through ALBUKHR's internal/contributor structure
Network scope: Network-aware; this governance document does not authorize Testnet changes as part of Mainnet delivery.
Control statement. This Standard creates a separate Internal Project path. It does not convert Internal Projects into Core Projects or External Projects, and does not grant funding, investment, staking, payment, withdrawal or activation rights merely because a contributor or administrator has an internal role.
1. Purpose and class definition
An Internal Project is a project initiated, sponsored or operated within ALBUKHR's own organizational, contributor or internal business structure and accepted by the authorized Internal Project sponsor. Internal status is determined by verified ownership/sponsorship and the approved project registry classification, not by a browser-supplied label.
This Standard governs internal project admission, contributor roles, planning, funding proposals, review, readiness, controlled activation, monitoring, suspension and closure. It applies only to the Internal class.
2. Governing principles
Internal Projects have a named accountable sponsor and a named operating lead.
Contributor participation is not equity, employment, agency, custody authority or entitlement to rewards unless a separate signed instrument expressly establishes that relationship.
Internal project budget requests are proposals until approved and funded through the authorized financial process.
Internal project funds, investor principal, project operating capital, RR, WLR, restricted/escrow funds and general treasury must be separately classified and reconciled.
No project may self-certify its own financial readiness or use contributor access to bypass approval.
Internal project approval does not imply external-marketplace publication or investor eligibility.
Mainnet and Testnet identities, wallet addresses, payment references, balances and ledgers must never be mixed.
Existing working contributor and project workflows must be preserved; implementation changes require compatibility and regression evidence.
3. Lifecycle
IDEA → SPONSOR_ACCEPTED → INTERNAL_PREPARATION → INDEPENDENT_REVIEW → APPROVED_IN_PRINCIPLE → FUNDING_AUTHORIZED (if applicable) → CAPABILITY_READINESS → FINAL_SUPER_ADMIN_AUTHORIZATION → ACTIVE
Possible control states are DRAFT, SUBMITTED, UNDER_REVIEW, CHANGES_REQUIRED, APPROVED_IN_PRINCIPLE, READY_FOR_AUTHORIZATION, ACTIVE, RESTRICTED, PAUSED, SUSPENDED, CLOSED and REJECTED. These are governance meanings, not a declaration that every status exists in the current schema. Map them to live database enums/RPCs before implementation; do not mutate production enums solely to match this list.
APPROVED_IN_PRINCIPLE is not an authorization to spend, accept investment or activate financial features. ACTIVE must be capability-scoped (for example, operational-only, marketplace-visible, investment-enabled or staking-enabled).
4. Internal project admission dossier
Each proposal must include: (a) project purpose and measurable outputs; (b) sponsor and accountable lead; (c) contributors and role boundaries; (d) operating model and location; (e) work plan and milestones; (f) capital request and detailed use of funds; (g) operating budget and runway assumptions; (h) revenue/cost assumptions where relevant; (i) dependencies and procurement plan; (j) risk register and mitigations; (k) legal/compliance considerations; (l) data/security requirements; (m) delivery and continuity plan; (n) requested capabilities; and (o) evidence supporting material claims.
Each submission is versioned. Draft edits do not overwrite reviewed versions. Material changes require a new version and renewed review. Evidence must be linked to the exact version, stored with appropriate access controls, and retained in the audit history.
5. Roles and separation of duties
Project Sponsor: accountable for business purpose, scope, budget request and delivery outcome.
Project Lead: manages execution and reports progress; cannot approve own submissions.
Contributor: receives only task-scoped access and must not gain financial or administrative powers by implication.
Internal Reviewer: independently assesses completeness, feasibility and evidence.
Finance/Treasury control: validates budget classification, availability, authorization, custody and reconciliation where funds are involved.
Risk/Compliance control: assesses material operational, financial, legal, safety, privacy and third-party risks.
Engineering/Security: validates architecture, permissions, integrations, data protection and test evidence.
Super Admin: makes final governance decision and authorizes only the explicitly cleared capabilities.
Role names in this document do not grant database privileges. Server-side role checks, project scope, network binding, MFA/AAL2 where required, RLS and audit logging must be independently verified.
6. Funding and financial controls
A funding request must identify the source, amount, denomination, purpose, beneficiary, budget line, release conditions, approver and evidence. No funding commitment is created by an approved plan alone. Disbursement requires a separate authorized payment process, verified recipient, supported payment rail, idempotency and reconciled accounting.
Where an Internal Project offers investment, staking or withdrawal rights, the applicable approved Global Financial Governance Standard and activity-specific policies apply in full. RR, WLR, principal, operating capital, escrow/restricted funds and treasury are not interchangeable. No internal status, contributor badge or budget approval may waive reserve requirements.
No manual spreadsheet, screenshot or owner declaration may substitute for authoritative ledger and custody evidence. Financial records must not be stored in LocalStorage/sessionStorage.
7. Review and readiness gates
Before final activation, verify: (1) project identity and Internal classification; (2) sponsor and authority; (3) current approved dossier; (4) contributor role boundaries; (5) deliverability and milestones; (6) approved budget and source of funds; (7) risk assessment; (8) legal/compliance review appropriate to activity; (9) disclosure/consent if users or investors are affected; (10) operational and security readiness; (11) required financial custody, liquidity, RR/WLR and accounting controls for the requested activity; (12) server-side authorization; (13) monitoring, incident and rollback plan; (14) current immutable readiness record.
A gate may be PASS, FAIL, BLOCKED, NOT_VERIFIED or NOT_APPLICABLE. NOT_APPLICABLE requires a written rationale and authorized approval. NOT_VERIFIED is not a pass. Missing or stale evidence fails closed for the dependent capability.
8. Capability-scoped activation
The final decision must enumerate enabled and disabled capabilities. Operational project work may be authorized without authorizing investment or staking. Marketplace visibility does not imply financial eligibility. Each financial capability must recheck current policy and financial controls at the time of admission and settlement; a historic activation snapshot is not a permanent bypass.
9. Monitoring, change and intervention
The Project Lead provides milestone and budget variance reports at the cadence set in the approval decision. Material scope, ownership, beneficiary, funding, risk, supplier, data, technical or terms changes require change review before implementation. Incidents, suspected misuse, material variance, missing evidence or control deterioration trigger capability restriction or pause under the authorized incident process. Closure requires final account reconciliation, asset/data disposition, outstanding obligation review and an auditable closure decision.
10. Prohibited shortcuts
No self-approval; no contributor privilege escalation; no unapproved transfer between financial classes; no use of Testnet evidence for Mainnet; no hidden project-status changes; no unsupported Pi payment/payout rail; no false claims of funding, liquidity, returns or completed milestones; no alteration of historic financial records; and no deployment based solely on a document approval.
11. Acceptance criteria for implementation
Implementation is accepted only when positive and negative tests prove project-class isolation, role scoping, self-approval rejection, version/evidence binding, network isolation, budget approval boundaries, capability-scoped activation, audit history, idempotency, concurrency safety, fail-closed behavior and regression of existing Internal workflows. Tests must use synthetic or approved non-financial fixtures, never live Mainnet financial records.
12. Approval and status
This Standard is approved for internal governance control by the Founder/Super Admin on 8 December 2026. Approval adopts the governance requirements above; it does not attest that any particular Internal Project is ready, funded, technically active or entitled to financial operations.
Founder / Super Admin Approval Record
Decision: APPROVED FOR ALBUKHR INTERNAL GOVERNANCE CONTROL Approving authority: Buhari Saidu — Founder, Super Admin and Funder, ALBUKHR Investment Limited Approval date: 8 December 2026 Approval basis: The Founder expressly instructed that the original handwritten signature image already held in the ALBUKHR application repository be used as the approval mark for this governance document family.
�
Signature source: images/signature/file_00000000a0b48210894526c62757a678.png in MuhmdBuharisaeed/albukhr-app (whitepaper.html identifies the signatory as Buhari Saidu, Founder). The signature image is referenced from the repository; this package does not alter the Whitepaper's own Draft for Review / signature-pending designation.
Approval scope and limits: This approval adopts the governance rules, project-class boundaries, decision rights and internal control requirements stated in this document, subject to applicable law and binding Pi Network/platform rules. It does not certify that a database control, API, payment rail, custody balance, reserve calculation, security test, regulatory licence, KYB status, Pi Network approval or production deployment exists or has passed verification. A control remains NOT_VERIFIED until supported by reproducible evidence. No financial transaction or custody movement is authorized by this document.
Integrity: The final file hash is recorded in the package manifest after the files are frozen. Any later edit requires a new version and approval record.
