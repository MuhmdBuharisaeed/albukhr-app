Core Financial Operations — Acceptance Matrix v1.0
This matrix is the required offline/contract test baseline for implementation. All financial tests must use fixtures, mocks, or rollback-only transactions; they must not create a real Pi payment or mutate production balances.
ID
Area
Scenario
Expected result
ID-01
Project identity
Core Slot 1–7 exact Mainnet identity
Pass only for matching project_id, project_code, core_slot, project_type='core', network='mainnet'
ID-02
Project identity
Slot 0, 8, null, wrong code, wrong project ID
Fail closed
ID-03
Project class
Internal/External project sent to Core route/RPC
Reject; no side effect
ID-04
Network
Testnet project or client network spoof
Reject; no Mainnet read/write
ID-05
HAUWAL
HAUWAL Slot 7 through all Core queue/readiness/operation paths
Same capability and checks as Slots 1–6; no special manual-only exclusion
PI-01
Identity
Missing/invalid Pi bearer token
401; no payment or database mutation
PI-02
Identity
Client-supplied UID differs from verified Pi UID
Reject
PI-03
Secrets
Service key / Pi server key in frontend bundle
Test fails
LIQ-01
Add Liquidity
No active Global Receiving Wallet
Preflight blocked; no Pi payment creation
LIQ-02
Add Liquidity
Treasury receiver differs from registry address
Preflight/approval blocked
LIQ-03
Add Liquidity
Missing/stale/unauthorized readiness snapshot
Payment initiation blocked
LIQ-04
Add Liquidity
Amount exceeds remaining liquidity gap
Reject before approval and again at settlement
LIQ-05
Add Liquidity
Same payment ID replay, same immutable fields
Idempotent response; one payment row and one credit
LIQ-06
Add Liquidity
Same payment ID with different project, UID, amount, action or receiver
Reject; no second ledger entry
LIQ-07
Add Liquidity
Pi reports cancelled/user-cancelled
Cancel binding only after authoritative Pi verification; no credit
LIQ-08
Add Liquidity
Pi completion timeout / callback missing
Mark uncertain and reconcile; never create duplicate payment automatically
LIQ-09
Add Liquidity
Successful completion
One verified liquidity payment + one treasury credit + one settled binding + audit; no stake and no project status change
LIQ-10
Add Liquidity
Old registry wallet rotated after payment bound
Existing in-flight binding stays tied to its immutable original registry version/address
WDR-01
Withdrawal
Request for another user's stake
Reject
WDR-02
Withdrawal
Stake not matured/unlocked or invalid status
Reject
WDR-03
Withdrawal
Unsupported withdrawal type
Reject
WDR-04
Withdrawal
Requested amount plus fee exceeds remaining stake/reward
Reject under row lock
WDR-05
Withdrawal
Prior pending/approved/paid amount exists
Subtract from remaining balance; do not double-reserve
WDR-06
Withdrawal
Fee policy changes after request creation
Existing request continues with its saved policy snapshot; preview/worker must not hard-code 1%
WDR-07
Withdrawal
Core admin queue query
Includes only Mainnet Core Slots 1–7; no Internal/External rows
WDR-08
Withdrawal
Core review RPC called with a non-Core request UUID
Reject even if caller has an Admin role
WDR-09
Withdrawal
Approval decision
Request becomes approved; no Pi payout and no paid status
WDR-10
Withdrawal
WLR account absent, unverified, stale, or insufficient
Payout remains blocked; available funds are not inferred from stake totals
WDR-11
Withdrawal
Concurrent requests consume same WLR
Atomic reservation/row locking prevents overspending
WDR-12
Withdrawal
A2U gate closed
Worker returns disabled without queue claim, payment creation, submit or completion
WDR-13
Withdrawal
A2U create/submission outcome uncertain
Reconciliation required; no automatic duplicate payment
WDR-14
Withdrawal
Pi payment not verified/completed
Request must not be marked paid
DIS-01
Treasury disbursement
Source custody class is Principal/RR/WLR/Escrow/Payout Clearing
Deny unless a separately approved purpose-specific policy explicitly permits it
DIS-02
Treasury disbursement
Operating/General Treasury source lacks verified account/evidence/current snapshot
Deny
DIS-03
Treasury disbursement
Available balance is below amount or encumbrances/reservations are omitted
Deny; fail closed
DIS-04
Treasury disbursement
Requester attempts to approve own request
Reject; maker-checker separation enforced
DIS-05
Treasury disbursement
Duplicate idempotency key
Return the original request or reject conflicting payload; never create a second outgoing transfer
DIS-06
Treasury disbursement
External transfer intent timed out
uncertain_outcome; hold reservation; reconcile before retry
DIS-07
Treasury disbursement
Evidence project/account/amount/beneficiary/tx reference mismatch
Reject finalization; no debit ledger entry
DIS-08
Treasury disbursement
Verified external transaction
Append one debit and audit event; do not rewrite historical rows
DIS-09
Treasury disbursement
Attempt to reduce project_treasury.verified_liquidity as a substitute for custody accounting
Test fails; use separate custody/disbursement accounting
SEC-01
RLS/ACL
Browser directly selects or writes financial tables
Denied; use scoped RPC/API only
SEC-02
RLS/ACL
Anonymous caller invokes a SECURITY DEFINER financial RPC
Denied
SEC-03
RLS/ACL
Authenticated non-admin calls an Admin workspace/review/disbursement RPC
Denied
SEC-04
RLS/ACL
Admin token lacks AAL2 or role is inactive/revoked
Denied
SEC-05
Audit
Any review, reserve, execution or reconciliation transition
Append-only audit event includes actor, role, project, request ID, reason and evidence digest
OPS-01
Regression
Existing Mainnet stake/investment and Dock Navigation
Unchanged
OPS-02
Regression
Existing Admin Core Lifecycle and Treasury configuration
Existing features preserved
OPS-03
Regression
Internal/External project modules
No file/data/permission changes
OPS-04
Production safety
Test run
Uses mocks/fixtures or BEGIN/ROLLBACK; no production financial mutations
Minimum release evidence
A release candidate is not accepted until all applicable tests above pass, the exact live database function signatures/ACL/RLS state are re-inventoried, Supabase security advisors are reviewed, API-only and cross-repository tests pass, and the deployment commit is confirmed. A feature flag remains off until its separate release gate is approved.
