"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(
  path.join(__dirname, "..", "js", "core", "core-liquidity-incomplete-payment-recovery.js"),
  "utf8"
);

function dto(overrides = {}) {
  return {
    identifier: "pi-core-liquidity-001",
    user_uid: "pi-mainnet-user-001",
    amount: 12.5,
    network: "Pi Network",
    direction: "user_to_app",
    metadata: {
      network: "mainnet",
      action: "add_liquidity",
      project_type: "core",
      project_code: "AZMAN-4080",
      engine: "CORE_LIQUIDITY_V1"
    },
    status: {
      developer_approved: true,
      transaction_verified: true,
      developer_completed: true,
      cancelled: false,
      user_cancelled: false
    },
    transaction: { verified: true, txid: "pi-mainnet-tx-001" },
    ...overrides
  };
}

function harness(payment) {
  const calls = [];
  const listeners = new Map();
  const window = {
    Pi: {
      async authenticate(scopes, onIncompletePaymentFound) {
        if (payment) onIncompletePaymentFound(payment);
        return { accessToken: "memory-only-token", user: { uid: "pi-mainnet-user-001" } };
      }
    },
    AlbukhrPiAuth: {
      getNetwork: () => "mainnet",
      getAccessToken: () => "memory-only-token",
      getCurrentUser: () => ({ pi_uid: "pi-mainnet-user-001" })
    },
    AlbukhrApi: {
      async post(route, body) {
        calls.push({ route, body });
        if (route === "/api/core-liquidity-approve") {
          return { payment_id: body.payment_id, project_code: body.project_code, amount: body.amount };
        }
        if (route === "/api/core-liquidity-complete") {
          return {
            network: "mainnet",
            payment_id: body.payment_id,
            project_code: body.project_code,
            receiving_wallet_binding: "settled",
            accounting_effect: "core_liquidity_only",
            stake_created: false,
            completion: { status: { developer_completed: true } },
            settlement: { success: true, accounting_effect: "core_liquidity_only", stake_created: false }
          };
        }
        if (route === "/api/core-liquidity-cancel") {
          return {
            success: true,
            network: "mainnet",
            payment_id: body.payment_id,
            state: "cancelled",
            verified_pi_cancellation: true,
            accounting_effect: "none"
          };
        }
        throw new Error(`Unexpected route: ${route}`);
      }
    },
    addEventListener(type, callback) {
      listeners.set(type, callback);
    }
  };
  const sandbox = { window, console: { warn() {}, error() {} }, Promise, Map, Object, Array, String, Number, Boolean, Error };
  vm.runInNewContext(source, sandbox, { filename: "core-liquidity-incomplete-payment-recovery.js" });
  return { window, calls, listeners };
}

test("captures only the Mainnet Core add_liquidity DTO and preserves the existing Pi auth callback", async () => {
  const h = harness(dto());
  let originalCallbackCalled = false;
  await h.window.Pi.authenticate(["username"], () => { originalCallbackCalled = true; });
  assert.equal(originalCallbackCalled, true);
  assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 1);
  await h.window.AlbukhrCoreLiquidityPaymentRecovery.retryPending();
  assert.deepEqual(h.calls.map(call => call.route), [
    "/api/core-liquidity-approve",
    "/api/core-liquidity-complete"
  ]);
  assert.equal(h.calls[1].body.txid, "pi-mainnet-tx-001");
  assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 0);
});

test("cancelled Mainnet Core liquidity payment is reconciled by the trusted API only", async () => {
  const cancelled = dto({
    status: { developer_approved: true, transaction_verified: false, developer_completed: false, cancelled: true, user_cancelled: false },
    transaction: null
  });
  const h = harness(cancelled);
  await h.window.Pi.authenticate(["username"], () => {});
  await h.window.AlbukhrCoreLiquidityPaymentRecovery.retryPending();
  assert.deepEqual(h.calls.map(call => call.route), ["/api/core-liquidity-cancel"]);
  assert.equal(h.calls[0].body.payment_id, cancelled.identifier);
  assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 0);
});

test("payment without a verified transaction ID remains queued after idempotent approval", async () => {
  const incomplete = dto({
    status: { developer_approved: true, transaction_verified: false, developer_completed: false, cancelled: false, user_cancelled: false },
    transaction: null
  });
  const h = harness(incomplete);
  await h.window.Pi.authenticate(["username"], () => {});
  await h.window.AlbukhrCoreLiquidityPaymentRecovery.retryPending();
  assert.deepEqual(h.calls.map(call => call.route), ["/api/core-liquidity-approve"]);
  assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 1);
});

test("does not capture Internal, External, Testnet or non-Core payment DTOs", async () => {
  const fixtures = [
    dto({ metadata: { network: "mainnet", action: "add_liquidity", project_type: "internal", project_code: "INT-1", engine: "CORE_LIQUIDITY_V1" } }),
    dto({ metadata: { network: "mainnet", action: "external_project_funding", project_type: "external", project_code: "EXT-1", engine: "CORE_LIQUIDITY_V1" } }),
    dto({ metadata: { network: "testnet", action: "add_liquidity", project_type: "core", project_code: "AZMAN-4080", engine: "CORE_LIQUIDITY_V1" } }),
    dto({ metadata: { network: "mainnet", action: "core_investment", project_type: "core", project_code: "AZMAN-4080", engine: "CORE_LIQUIDITY_V1" } })
  ];
  for (const fixture of fixtures) {
    const h = harness(fixture);
    await h.window.Pi.authenticate(["username"], () => {});
    assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 0);
  }
});

test("recovery is bound to the authenticated Pioneer and uses no browser storage", () => {
  assert.match(source, /currentPiUid\(\)/);
  assert.match(source, /payment\.user_uid/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB/);
  assert.match(source, /AlbukhrApi/);
  assert.match(source, /getAccessToken/); // The shared API Core owns Authorization headers.
});
