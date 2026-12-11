ALBUKHR Core Financial Operations — Contract Freeze v1.0
Status: Architecture contract frozen for implementation planning. Not a production release.
Scope: ALBUKHR Mainnet Core Projects, Slots 1–7.
Asset: PI.
Network: mainnet only.
Effective code baseline: 11 December 2026 repository heads recorded below.
1. Purpose and scope
This contract defines three distinct financial operations that must not be merged into one generic “Add/Withdraw” action:
Core Add Liquidity — a Pioneer-initiated User-to-App (U2A) contribution into one Core Project's verified-liquidity ledger.
Investor Withdrawal — a request to receive capital or reward associated with one specific stake. It is not a withdrawal from the project's operating treasury.
Core Treasury Disbursement — an authorized use of project-held funds for an approved project purpose. It is not an investor withdrawal and must not reuse withdrawal_requests.
The workspace may present these capabilities together, but their API routes, authorization, balances, reserves, state machines, ledger entries, and audit trails remain separate.
This contract covers ALBUKHR-owned infrastructure only. It does not create or fill Core Project business data, change another owner's project records, or alter Internal/External Project workflows.
2. Pinned source baseline
Repository
Main branch commit
Relevant source
albukhr-app
677ef3ac20d277c09fe51f80e941a9febe070b23
project.html, js/project.js, js/project-treasury.js, Core liquidity recovery and staking modules
albukhr-admin
b8f0f4ad5d5583ad2930555d173e153f14732f47
admin-core-lifecycle.html, admin-core-treasury.html, js/admin-core-treasury.js, admin-withdrawals.html, js/admin-withdrawals.js
albukhr-api
457bc8760c47f12ce1b3c33405ade3434cb31038
src/financial-gateway.js, src/core-liquidity-gateway.js, src/core-liquidity-cancel-gateway.js, src/a2u-payout-service.js, src/pi-a2u-client.js, src/a2u-reconciliation-router.js
Supabase Mainnet
ribpntyqdleytsyktdfb
Live catalog and read-only Mainnet inspection
Repository references must be refreshed from main before implementation because the commits above are the inspected baseline, not a promise that main cannot move.
3. Non-negotiable invariants
3.1 Project and network identity
Every Core financial operation must resolve and validate all of the following on the server/database side:
project_id is the canonical project identity.
project_code resolves to that same project_id.
project_type = 'core'.
core_slot BETWEEN 1 AND 7.
network = 'mainnet'.
The operation is attached to the exact project and cannot be re-bound to another project.
No UI label, URL parameter, browser metadata, client-supplied UID, or local storage value is an authorization source. HAUWAL Slot 7 uses the same project identity and capability path as Slots 1–6; no manual-only exception is allowed.
3.2 Trusted boundaries
The App uses the existing ALBUKHR API Core and Supabase Core; it must not introduce a second Supabase client source.
Pi identity must be verified by the trusted API using the user's bearer token and Pi Platform identity endpoint.
Pi Server API keys, app wallet secret seeds, Supabase service-role keys, and operational API keys must remain server-side.
Browser clients never write treasury, custody, payment, withdrawal, payout-attempt, or ledger tables directly.
Admin access to financial data is through narrowly scoped, server-authoritative RPC/API responses with AAL2 checks.
Existing Finance Admin, Approval Admin, and Super Admin role boundaries are preserved. No role receives a broader authority as a side effect of this work.
No financial transaction state is persisted in localStorage or sessionStorage.
3.3 Accounting and custody semantics
The global receiving wallet is a payment destination, not a project reserve account and not a consolidated project balance.
project_treasury.verified_liquidity records verified Core liquidity contributions against the project's target. It must not be represented as a live spendable cash balance.
A Core liquidity credit must not create an investment stake.
Investor Principal, Reward Reserve (RR), Withdrawal Liquidity Reserve (WLR), Operating, Escrow, General Treasury, and Payout Clearing remain separate fund classes.
A custody snapshot is an observation supported by evidence; it is not itself a transfer or a payment.
The custody balance partition remains: total_balance = available_balance + frozen_balance + pledged_balance + encumbered_balance + unclassified_balance.
NOT_VERIFIED, stale, missing, or digest-invalid custody evidence is not a passing reserve check.
Financial corrections are append-only compensating events; do not overwrite historical payment, stake, withdrawal, treasury, or custody records.
4. Live audit findings that shape the contract
The following are verified from the current Mainnet catalog and current repository source.
4.1 Core Add Liquidity
Existing API routes in src/core-liquidity-gateway.js:
GET /api/core-liquidity-workspace?project_code=...
GET /api/core-liquidity-history?project_code=...
POST /api/core-liquidity-approve
POST /api/core-liquidity-complete
POST /api/core-liquidity-cancel
The API currently validates Mainnet Core slot identity, the project treasury, readiness snapshot, global receiving-wallet state, immutable payment binding, payer Pi UID, amount, recipient and Pi payment status. Settlement uses public.settle_project_liquidity_payment(...) and records a Core-only credit. The gateway explicitly marks stake_created = false.
Release blocker: the financial gateway mounts the Core Liquidity U2A and cancellation routers only when CORE_LIQUIDITY_U2A_ENABLED=true. The inspected Render environment key inventory did not contain this flag, and the current Treasury Admin page explicitly says the funding gateway is not enabled. This contract does not enable it.
Integration gap: the current project page has Stake and withdrawal controls but no complete Pioneer-facing Core Add Liquidity flow wired to the existing Core Liquidity endpoints. The generic App treasury engine also blocks addProjectLiquidity mutations. The missing App client must be added as a separate Core-specific module; do not un-block generic treasury mutation methods.
Required server-side hardening before enablement: the current workspace response computes liquidity_gap, and its readiness flag requires a positive gap. However, the inspected approval and settlement path does not visibly enforce payment_amount <= liquidity_gap. The implementation must enforce that condition atomically at approval/binding and again at settlement, or introduce a separately approved oversubscription policy. The default contract is no overfunding beyond the current target.
4.2 Investor Withdrawal
Existing API routes in src/financial-gateway.js:
GET /api/my-withdrawals?network=mainnet
POST /api/withdrawal-request
POST /api/pay-withdrawal (operations-key guarded; delegates to the central A2U service)
The live Mainnet database has two public.create_my_withdrawal_request overloads. The five-argument overload used by the API is service-role-only. It:
Requires Mainnet and reward or capital withdrawal type.
Resolves the user and wallet from the canonical pi_uid.
Locks the exact stake row and checks user ownership, Mainnet network, stake status and unlock date.
Uses the current active public.albukhr_fee_policies row.
Calculates fee and total deduction on the server.
Reserves amounts for pending, approved, and paid requests when calculating remaining capital/reward.
Creates a pending request linked to the original stake and project.
The active Mainnet fee policy observed is transaction_type='all', rate=0.01 (1%), version 1. The SQL function is policy-driven; the API preview and A2U worker also contain a hard-coded 1% assumption. This is a forward-compatibility defect: if the approved database fee policy changes, the API preview can misstate the fee and the payout worker rejects the request. The database's immutable request snapshot (fee_policy_id, fee_rate, fee_amount, net_amount) is authoritative. The API and payout worker must consume that snapshot instead of re-imposing a constant.
The live albukhr_security.review_withdrawal_request(uuid,text,text) requires AAL2 and an active super_admin, finance_admin, or approval_admin role. It approves or rejects a request and writes an audit event; approval does not send Pi.
Core isolation blocker: the current get_withdrawal_review_queue() returns Mainnet pending and approved requests across project classes. It does not filter to Core Slots 1–7. The existing global Withdrawal Review page and RPC must not be repurposed as a Core-only workspace without a Core-scoped query/decision guard. A new Core queue and Core-scoped review RPC are required; they must reject non-Core projects even if called directly with a valid withdrawal UUID.
Reserve blocker: the request-creation function checks the remaining amount on the stake and prior withdrawal deductions. The inspected A2U payout path validates the approved request, stake identity, amount, fee policy and Pi payment lifecycle, but no WLR custody reservation/availability check was found in that payout path. A2U must remain disabled for Core withdrawals until the Core-scoped WLR reservation is integrated atomically.
4.3 A2U Mainnet gate
The API source src/pi-a2u-client.js sets MAINNET_A2U_OFFICIALLY_SUPPORTED = false. a2uEnabled() requires that source constant plus the relevant environment approvals. Setting environment variables alone cannot override the source gate.
The Admin Withdrawal Review page currently says payouts are disabled and exposes no manual payment / Mark as Paid control. Its A2U reconciliation panel is read-only; it must remain so until a separately approved payout release.
Pi's current official documentation has a scope nuance: the Advanced Payments page says A2U is currently Testnet-only, while the Mainnet launch guide says selected Mainnet apps may apply for an Outgoing Wallet. ALBUKHR must therefore keep A2U closed until Pi confirms eligibility for this exact app and the required Outgoing Wallet approval is independently verified. See references in Section 12.
4.4 Core Treasury Disbursement
The live database contains:
public.project_treasury and public.project_treasury_transactions.
albukhr_security.financial_custody_accounts.
albukhr_security.financial_custody_balance_snapshots.
albukhr_security.financial_custody_evidence.
albukhr_security.financial_custody_review_events.
Custody accounts support PI fund classes principal, reward_reserve, withdrawal_liquidity_reserve, operating, escrow, general_treasury, and payout_clearing. Custody snapshots are evidence-linked, digest-bearing, and have a balance-partition constraint.
Missing capability: no Core Treasury disbursement/debit request RPC or project-scoped disbursement workflow was found in the live function catalog. project_treasury_transactions allows a debit transaction type, but this does not by itself authorize or implement disbursement. Its current balance_after is driven by the Core liquidity contribution field; it must not be treated as a spendable custody balance.
Live data readiness: current counts for the seven Mainnet Core slots were zero for custody accounts, custody snapshots, custody evidence, investor withdrawal requests, Core liquidity payment records, and Core Treasury transaction records. No data was inserted or changed by this audit.
4.5 Database access boundary
The inspected financial tables have RLS enabled. The custody account, snapshot and evidence tables have FORCE ROW LEVEL SECURITY; direct table privileges were not granted to anon or authenticated, and the custody tables also do not expose direct service_role table access. The public financial tables have service-role-only SELECT grants and no direct anon/authenticated SELECT grants in the inspected catalog. The RPC layer is therefore the intended read/write boundary. Preserve this: no direct table grants or broad RLS policies should be added to make the UI work.
5. Contract A — Core Add Liquidity (U2A)
5.1 Actor and authority
Initiator: authenticated Pioneer in Pi Browser.
Identity: Pi UID obtained from trusted Pi Platform identity verification; never accepted from browser metadata as authority.
Payment execution: Pi frontend SDK creates the U2A payment; ALBUKHR API server approves/completes through the Pi Platform API.
Admin role: Admins monitor readiness, payment history and reconciliation. Admin sessions do not impersonate a Pioneer payment.
5.2 Preconditions
All must pass before creating a payment:
Exact project identity resolves to project_type='core', core_slot 1..7, network='mainnet'.
Project status is approved or active under the liquidity contract.
Mainnet Core Treasury is configured and active/locked as permitted by the existing contract.
Current pre-liquidity readiness snapshot is authorized and bound into payment metadata.
Global Receiving Wallet Registry has an active, verified and Governance-activated Mainnet receiving wallet.
Project Treasury receiver exactly matches that active registry address.
liquidity_gap = max(required_liquidity - verified_liquidity, 0) is positive.
Payment amount is positive and no greater than the current liquidity gap (default no-overfund rule).
There is no duplicate/conflicting payment identity or unsettled binding for the same Pi payment ID.
5.3 State machine
preflight_ready → payment_created → binding_created → pi_approved → blockchain_submitted → pi_completed_verified → treasury_settled
Exceptional states: cancelled, incomplete, uncertain_outcome, reconciliation_required, rejected.
A timeout or missing browser callback is not proof of cancellation or failure. Use the existing incomplete-payment recovery and immutable binding. Do not create a second payment while the first outcome is uncertain.
5.4 Settlement contract
On verified final Pi completion, one database transaction must:
Revalidate the immutable Mainnet payment binding (project, payer UID, amount, action, registry ID/version and wallet address).
Enforce the current gap/overfund rule.
Insert one unique project_liquidity_payments row (action='add_liquidity', pi_status='completed', verification_status='verified').
Increment the project's verified liquidity contribution total.
Append one project_treasury_transactions credit with the Pi payment reference.
Transition the payment binding from bound to settled.
Write the audit event.
It must not create a stake, change project status, allocate funds to RR/WLR/Operating, or imply a spendable custody balance.
5.5 App/Admin placement
Pioneer flow: new Core-only App module, loaded only for eligible Core project pages. Keep existing staking module and Dock Navigation unchanged.
Admin view: Core Financial Operations workspace displays readiness, active receiver status, verified contributions, remaining gap, payments and reconciliation; it does not create U2A payments.
Existing admin-core-treasury.html remains the configuration/readiness page until the new workspace is integrated without replacing existing controls.
6. Contract B — Investor Withdrawal (Capital / Reward)
6.1 Actor and identity
Initiator: the investor/Pioneer who owns the stake.
Identity: server-verified Pi UID, resolved to the canonical Mainnet user; stake ownership is checked against user ID, Pi UID, project ID and network.
Request: the exact stake_id, withdrawal_type (capital or reward) and requested amount.
Admin review: existing Finance/Approval/Super Admin roles and AAL2, preserved.
6.2 Canonical amount and fee semantics
The database active fee policy and the request's saved fee snapshot are authoritative. For the current five-argument SQL request contract:
requested_amount is the amount the investor asks to receive.
fee_amount = round(requested_amount * fee_rate, 3).
total_deduction = requested_amount + fee_amount.
net_amount / wallet_receive currently equals requested_amount (fee is on top, not withheld from the requested receive amount).
Remaining capital/reward is reduced by requested_amount + fee_amount for requests with status pending, approved, or paid.
The active Mainnet fee policy observed is 1%, but the policy table, not a browser constant or API constant, is authoritative. The payout service must validate against the saved request policy snapshot and not compare every request to a hard-coded 1% constant.
6.3 Preconditions
Stake belongs to the exact canonical Mainnet user and project.
Stake status is allowed (active or matured) and unlock date has passed, as required by the current DB request function.
Request type is capital or reward.
Requested amount plus fee does not exceed remaining amount after earlier pending, approved, and paid deductions.
A single active request per stake/type is enforced under a row lock.
Before payout approval/release, an eligible and current project-scoped WLR custody account and atomic reserve availability check must pass. This is a new prerequisite; it is not implemented in the inspected A2U path.
6.4 State machine
pending → approved → payout_queued → payout_processing → paid
Other allowed outcomes: rejected, cancelled, uncertain_outcome, reconciliation_required, payout_failed (attempt record).
The existing withdrawal_requests.status constraint remains pending | approved | paid | rejected | cancelled until a separately reviewed migration is designed. Worker states live in withdrawal_payout_attempts and/or a dedicated append-only event trail; do not casually overload the existing request status constraint.
Approval is not payout. A request can be approved while A2U is disabled. Do not mark it paid, free its reserve, or trigger a second payment just because it was approved or a worker returned an ambiguous result.
6.5 Core-only Admin scope
The existing get_withdrawal_review_queue() is Mainnet-wide and not Core-filtered. The Core workspace must use a new Core-only queue and a Core-only decision guard. Proposed signatures:
albukhr_security.get_core_withdrawal_review_queue_v1(p_project_id uuid DEFAULT NULL)
albukhr_security.review_core_withdrawal_request_v1(p_withdrawal_id uuid, p_decision text, p_reason text)
Both must prove the request's project_id resolves to Mainnet project_type='core', core_slot 1..7. The review wrapper must require AAL2 and an active allowed Admin role; it must not permit the general Mainnet queue's cross-class behavior to leak into the Core view.
6.6 Reserve and payout controls
WLR availability must be sourced from a current, digest-valid custody snapshot and account verification.
Active withdrawal requests must reserve funds atomically so two requests cannot consume the same WLR.
Reserve release happens only on an authoritative rejected/cancelled outcome or a verified payout completion under the approved accounting policy.
Pi A2U create → submit → complete remains entirely disabled for Mainnet until app-specific Pi eligibility/Outgoing Wallet approval and ALBUKHR approval are independently verified.
When eventually enabled, the A2U worker must retain its claim lease, durable create/submission intent markers, payment DTO identity checks, final Pi verification, idempotency and reconciliation-only behavior for uncertain outcomes.
7. Contract C — Core Treasury Disbursement
7.1 Definition
A Treasury Disbursement is a project-authorized outgoing use of a verified project custody account for a documented project purpose. It is not an investor withdrawal_request, not a reward/capital withdrawal, and not an Add Liquidity reversal.
7.2 Source-of-funds restrictions
Initial safe default:
Eligible source classes may include operating and general_treasury, but only where a current approved budget/purpose policy and verified custody account permit the spend.
principal, reward_reserve, withdrawal_liquidity_reserve, escrow, and payout_clearing are restricted by default. Each may only be used under its own explicit, separately authorized purpose/release contract. No fallback to an unrestricted Treasury balance is allowed.
project_treasury.verified_liquidity is never accepted as proof of spendable balance.
The shared Global Receiving Wallet is never treated as the source account for a disbursement.
7.3 Proposed data model (new, private schema)
Use additive objects under albukhr_security; do not add direct browser table grants:
core_treasury_disbursement_requests — immutable request identity, project ID, Mainnet scope, custody account ID/fund class, PI amount, purpose, budget reference, beneficiary reference, requester, state, reviewer, authority references, idempotency key and external execution reference.
core_treasury_disbursement_reservations — atomic reservation against a specific verified custody account/fund class so concurrent requests cannot spend the same available amount.
core_treasury_disbursement_events — append-only request/review/reservation/execution/reconciliation events.
core_treasury_disbursement_ledger — append-only confirmed outgoing movement records, linked to the exact request, project, source custody account and verified execution evidence.
These are proposed contracts, not live tables. Exact DDL, FK names, indexes and RLS/ACL statements are to be designed from a fresh catalog inventory during the implementation work package.
7.4 Proposed RPC contracts
albukhr_security.get_core_treasury_disbursement_workspace_v1(p_project_id uuid) — authenticated AAL2, read-only; returns only the authorized Mainnet Core project's accounts, verified snapshots, available/reserved amounts, policies, requests and blockers.
albukhr_security.create_core_treasury_disbursement_request_v1(p_project_id uuid, p_custody_account_id uuid, p_amount numeric, p_purpose_code text, p_budget_reference text, p_beneficiary_reference text, p_reason text, p_idempotency_key text) — authorized requester; validates project/account scope, fund class, budget/purpose policy, amount and source evidence; creates a pending request only.
albukhr_security.review_core_treasury_disbursement_request_v1(p_request_id uuid, p_decision text, p_reason text, p_authority_reference text) — AAL2 maker-checker review; reviewer must be an independent authorized actor, not the creator.
albukhr_security.reserve_core_treasury_disbursement_funds_v1(p_request_id uuid) — privileged server-side operation; locks the exact verified custody account and atomically reserves only available, non-frozen, non-pledged, non-encumbered, classified funds.
albukhr_security.finalize_core_treasury_disbursement_v1(p_request_id uuid, p_execution_reference text, p_evidence_id uuid, p_evidence_sha256 text) — privileged server-side operation after independently verified external settlement; checks exact project/account/amount/beneficiary/tx evidence and writes the append-only confirmed debit ledger/event.
albukhr_security.reconcile_core_treasury_disbursement_v1(p_request_id uuid, p_evidence_id uuid, p_reason text) — authorized reconciliation path; cannot auto-resubmit an uncertain transaction.
No RPC that sends Pi or releases a wallet transfer is part of this frozen contract. The actual execution adapter must be selected only after the relevant custody model/provider and Mainnet transfer authorization are verified.
7.5 State machine
draft → pending_review → approved → reserved → execution_pending → processing → paid
Alternative terminal/intermediate states: rejected, cancelled, failed, uncertain_outcome, reconciliation_required.
A request is not paid on approval or on a worker/API acknowledgement.
Reserve is held before an external transfer starts.
Any timeout after external execution intent becomes uncertain_outcome; retry is blocked until reconciliation.
Confirmed debit is recorded only after independent execution evidence passes.
Failed/rejected/cancelled requests release reservations only through an audited transition that proves no outgoing payment remains possible.
8. Core Financial Operations workspace contract
8.1 Admin workspace composition
For each of seven Core slots, show separate panels:
Project identity & lifecycle: slot, project ID/code, network, status and activation gate; read-only.
Add Liquidity: required target, verified contributions, remaining gap, receiving-wallet registry version/alignment, pending bindings, completed payment ledger, cancellation/uncertain worklist.
Investor Withdrawals: Core-only pending/approved request queue, amount/fee snapshot, stake and unlock details, WLR readiness/reservation, A2U gate and reconciliation status.
Treasury Disbursements: custody accounts/fund class, verified snapshot freshness, available/reserved balance, request/approval/execution/reconciliation trail.
Custody & Reserves: Principal, RR, WLR, Operating, Escrow, General Treasury and Payout Clearing separated; each is independently evidenced.
Audit: actor, role, AAL2, request ID/idempotency key, state change, evidence digest and timestamp.
8.2 Pioneer-facing App
Add Liquidity appears only for an eligible Core project and is powered by a dedicated Core liquidity client module.
Stake/invest remains the existing staking contract and is not changed by liquidity contributions.
Investor capital/reward withdrawal remains the stake-linked withdrawal flow; it must not display Treasury disbursement functionality.
No fake “Paid”, “Settled”, “Available” or “Ready” statuses are shown when the authoritative backend state is pending, blocked, uncertain, stale or not verified.
8.3 Access matrix
Capability
Pioneer
Approval Admin
Finance Admin
Super Admin
Service/API
Add Liquidity initiate
Yes, via Pi Browser
No
No
No
Pi approval/completion and settlement
Add Liquidity monitor
Own payment history
Read-only
Read-only
Read-only/oversight
Yes
Submit investor withdrawal request
Own stake only
No
No
No
Trusted API/DB
Review Core withdrawal
No
Existing permitted review authority
Existing permitted review authority
Oversight/authorized review
DB guard
A2U payout
No
No
No while gate closed
No while gate closed
Disabled until release gates pass
Request Treasury disbursement
Not applicable
No unless policy later grants
Proposed maker role
Oversight
No automatic transfer
Approve Treasury disbursement
No
Proposed independent checker
Not own request
Independent authorized approver
Guarded RPC
Execute/reconcile disbursement
No
No
No direct wallet execution
No direct wallet execution
Approved execution adapter only
The exact role-to-capability matrix must be reconciled with ALBUKHR's current Admin authorization catalogue before implementation. This table does not grant new rights.
9. Proposed API contract additions
Existing routes remain backward-compatible. New routes should be additive and must be scoped to Core project identity:
GET /api/admin/core-financial-workspace?project_id=... — AAL2 Admin session; returns one Core project's authorized financial workspace.
GET /api/admin/core-withdrawals?project_id=... — AAL2, Core Slots 1–7 only.
POST /api/admin/core-withdrawals/:withdrawal_id/review — AAL2; backend revalidates Core project class/slot before calling the guarded review RPC.
GET /api/admin/core-disbursements?project_id=... — AAL2 read-only requests and custody readiness.
POST /api/admin/core-disbursements — create a request only; never sends funds.
POST /api/admin/core-disbursements/:request_id/review — independent checker decision only.
These routes are proposals and do not exist in the pinned API baseline. Do not mount them until their RPC contracts and tests are implemented.
10. Release gates
Gate
Requirement before enabling the corresponding action
Core Add Liquidity
Active verified/activated Global Receiving Wallet; project treasury alignment; current authorized readiness snapshot; server-side liquidity-gap cap; U2A frontend callbacks; incomplete-payment recovery; end-to-end Pi QA; immutable binding and idempotent settlement tests
Investor Withdrawal request/review
Core-only queue/review guards; current policy snapshot; stake identity/eligibility and remaining-balance checks; WLR account verified; fresh custody evidence; atomic WLR reservations; no cross-project visibility
A2U payout
Explicit Pi eligibility and Outgoing Wallet approval for this app; ALBUKHR governance release; source gate updated only after that evidence; worker lease/idempotency tests; WLR settlement; reconciliation and no-double-pay tests; audited operations schedule
Treasury Disbursement
Approved source custody account and budget/purpose; current evidence/snapshot; fund-class restriction checks; independent maker-checker; reservation lock; supported transfer adapter; verified settlement evidence; append-only debit ledger; rollback/reconciliation tests
Global workspace
AAL2, project-scoped RPC, all seven slots present, HAUWAL same treatment, RLS/ACL tests, audit, network isolation and negative tests
11. Implementation sequence
Contract freeze — this document and JSON API contract are reviewed as the interface baseline.
Backend guard package — add Core-only query/review wrappers; harden Add Liquidity gap cap; align fee policy; design WLR reservation and disbursement schema from fresh live catalog.
API contracts — add Core-filtered routes and use existing trusted API clients; no financial rails enabled.
Admin workspace — additive Core financial workspace UI; preserve current Treasury configuration, lifecycle page, Dock Navigation and all unrelated modules.
App integration — Core-specific Pioneer Add Liquidity UI and status/history; leave staking and other project flows intact.
Offline/contract tests — run project-class, slot, network, identity, replay, concurrency, stale snapshot, overfund, reserve, fee, reconciliation and no-financial-write tests.
Mainnet SQL release — additive migration only after schema/ACL/RLS preflight, tests and explicit release review. Apply only the migration corresponding to tested code.
Payment/payout release — independent approvals for U2A and A2U; one rail at a time. Do not couple either to Core project activation.
12. External technical references
Pi Platform API / U2A model: https://developers.minepi.com/docs/api-reference/Platform — the platform API verifies identity and performs server-side U2A approval/completion. The frontend starts the U2A payment; the backend verifies and completes it. (Retrieved 11 December 2026.)
Pi Payments guide: https://developers.minepi.com/docs/accept-payment/Payments — documents frontend Pi.createPayment, server-side approval and completion, and handling incomplete payments.
Pi Advanced Payments: https://developers.minepi.com/docs/accept-payment/PaymentsAdvanced — currently states A2U is available only on Testnet.
Pi Mainnet launch guide: https://developers.minepi.com/docs/build-first-app/Launch — says selected Mainnet apps needing A2U must apply for an Outgoing Wallet. This supports keeping the ALBUKHR source-level gate closed until the exact app's eligibility and approval are verified.
Supabase secure data guide: https://supabase.com/docs/guides/database/secure-data — frontend access should use RLS and least privilege; service-role/secret keys remain server-only.
13. Explicit non-actions in this stage
No SQL DDL/DML, migration, RPC replacement, trigger, policy, grant or data seeding was executed.
No Mainnet or Testnet payment was started, approved, completed, cancelled or paid.
No A2U switch was enabled; no wallet seed or key was read or changed.
No Treasury, reserve or custody balance was changed.
No project status, owner data, term, budget or Core Project business content was changed.
No Render deployment or GitHub commit was made by this contract package.
Freeze decision: the three financial capabilities are now contractually separate. Implementation may proceed additively against this specification, with U2A/A2U/Disbursement execution gates remaining closed until their independent release requirements pass.
