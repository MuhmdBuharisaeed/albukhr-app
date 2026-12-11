"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const source = fs.readFileSync(
  path.join(ROOT, "js", "core", "core-liquidity-incomplete-payment-recovery.js"),
  "utf8"
);
const apiCoreSource = fs.readFileSync(
  path.join(ROOT, "js", "core", "albukhr-api-core.js"),
  "utf8"
);
const projectHtml = fs.readFileSync(path.join(ROOT, "project.html"), "utf8");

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

function harness(payment, network = "mainnet") {
  const calls = [];
  const listeners = new Map();
  const auth = {
    getNetwork: () => network,
    getAccessToken: () => "memory-only-token",
    getCurrentUser: () => ({ pi_uid: "pi-mainnet-user-001" })
  };
  const window = {
    Pi: {
      async authenticate(scopes, onIncompletePaymentFound) {
        if (payment) onIncompletePaymentFound(payment);
        return { accessToken: "memory-only-token", user: { uid: "pi-mainnet-user-001" } };
      }
    },
    AlbukhrPiAuth: auth,
    AlbukhrApi: {
      async post(route, body) {
        calls.push({ route, body });
        if (route === "/api/core-liquidity-approve") {
          return {
            payment_id: body.payment_id,
            project_code: body.project_code,
            amount: body.amount,
            receiving_wallet_binding: "bound"
          };
        }
        if (route === "/api/core-liquidity-complete") {
          // Exact shape returned by AlbukhrApi.post(): the inner response.data
          // payload. The outer `{ network: "mainnet" }` envelope is stripped.
          return {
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
          // Exact unwrapped cancellation payload; network is in the outer API envelope.
          return {
            success: true,
            payment_id: body.payment_id,
            project_code: body.project_code,
            state: "cancelled",
            verified_pi_cancellation: true,
            accounting_effect: "none",
            stake_created: false
          };
        }
        throw new Error(`Unexpected route: ${route}`);
      }
    },
    addEventListener(type, callback) { listeners.set(type, callback); }
  };
  const sandbox = { window, console: { warn() {}, error() {} }, Promise, Map, Object, Array, String, Number, Boolean, Error };
  vm.runInNewContext(source, sandbox, { filename: "core-liquidity-incomplete-payment-recovery.js" });
  return { window, calls, listeners, auth };
}

test("captures only Mainnet Core add_liquidity and does not pass it to the core_investment callback", async () => {
  const h = harness(dto());
  let originalCallbackCalled = false;
  await h.window.Pi.authenticate(["username"], () => { originalCallbackCalled = true; });
  assert.equal(originalCallbackCalled, false);
  assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 1);
  await h.window.AlbukhrCoreLiquidityPaymentRecovery.retryPending();
  assert.deepEqual(h.calls.map(call => call.route), [
    "/api/core-liquidity-approve",
    "/api/core-liquidity-complete"
  ]);
  assert.equal(h.calls[1].body.txid, "pi-mainnet-tx-001");
  assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 0);
});

test("accepts the API client's unwrapped completion payload without a duplicate network field", async () => {
  const h = harness(dto());
  const result = await h.window.AlbukhrCoreLiquidityPaymentRecovery.recoverOne(dto());
  assert.equal(result.payment_id, "pi-core-liquidity-001");
  assert.equal(result.state, "settled");
  assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 0);
});

test("preserves the original Pi Auth callback for every non-Core-Liquidity payment", async () => {
  const other = dto({ metadata: { network: "mainnet", action: "core_investment", project_type: "core" } });
  const h = harness(other);
  let originalCallbackCalled = false;
  await h.window.Pi.authenticate(["username"], () => { originalCallbackCalled = true; });
  assert.equal(originalCallbackCalled, true);
  assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 0);
  assert.equal(h.calls.length, 0);
});

test("confirmed cancellation is reconciled through the trusted cancellation API only", async () => {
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

test("an incomplete payment without a verified transaction ID remains queued after idempotent approval", async () => {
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

test("failed but not cancelled DTOs are not sent into the approval route", async () => {
  const failed = dto({
    status: { developer_approved: false, transaction_verified: false, developer_completed: false, cancelled: false, user_cancelled: false, failed: true },
    transaction: null
  });
  const h = harness(failed);
  await h.window.Pi.authenticate(["username"], () => {});
  await h.window.AlbukhrCoreLiquidityPaymentRecovery.retryPending();
  assert.equal(h.calls.length, 0);
  assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 1);
});

test("does not intercept Internal, External, Testnet or unrelated Core payment callbacks", async () => {
  const fixtures = [
    dto({ metadata: { network: "mainnet", action: "add_liquidity", project_type: "internal", project_code: "INT-1", engine: "CORE_LIQUIDITY_V1" } }),
    dto({ metadata: { network: "mainnet", action: "external_project_funding", project_type: "external", project_code: "EXT-1", engine: "CORE_LIQUIDITY_V1" } }),
    dto({ metadata: { network: "testnet", action: "add_liquidity", project_type: "core", project_code: "AZMAN-4080", engine: "CORE_LIQUIDITY_V1" } }),
    dto({ metadata: { network: "mainnet", action: "core_investment", project_type: "core", project_code: "AZMAN-4080", engine: "CORE_LIQUIDITY_V1" } })
  ];
  for (const fixture of fixtures) {
    const h = harness(fixture);
    let originalCallbackCalled = false;
    await h.window.Pi.authenticate(["username"], () => { originalCallbackCalled = true; });
    assert.equal(originalCallbackCalled, true);
    assert.equal(h.window.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 0);
  }
});

test("does not wrap Pi.authenticate when the current environment is Testnet", () => {
  const original = async function authenticate() { return true; };
  const testnetWindow = {
    Pi: { authenticate: original },
    AlbukhrPiAuth: {
      getNetwork: () => "testnet",
      getAccessToken: () => null,
      getCurrentUser: () => null
    },
    AlbukhrApi: { async post() { throw new Error("Testnet must not call this client."); } },
    addEventListener() {}
  };
  vm.runInNewContext(source, {
    window: testnetWindow,
    console: { warn() {}, error() {} },
    Promise, Map, Object, Array, String, Number, Boolean, Error
  });
  assert.equal(testnetWindow.Pi.authenticate, original);
  assert.equal(testnetWindow.AlbukhrCoreLiquidityPaymentRecovery.pendingCount(), 0);
});

test("refuses recovery API calls when authentication is on Testnet", async () => {
  const h = harness(null, "testnet");
  await assert.rejects(
    h.window.AlbukhrCoreLiquidityPaymentRecovery.recoverOne(dto()),
    /different authenticated Pioneer|Verified Mainnet Pi authentication is required/
  );
  assert.equal(h.calls.length, 0);
});

test("API Core strips the outer envelope but rejects Testnet before sending Mainnet API requests", () => {
  assert.match(apiCoreSource, /return data\?\.data;/);
  assert.match(apiCoreSource, /String\(network \|\| ""\)\.toLowerCase\(\) !== "mainnet"/);
  assert.match(source, /clean\(auth\.getNetwork\(\)\)\.toLowerCase\(\) !== MAINNET/);
  assert.doesNotMatch(source, /clean\(completion\.network/);
  assert.doesNotMatch(source, /clean\(result\.network/);
});

test("recovery is Pioneer-bound and stores PaymentDTOs only in memory", () => {
  assert.match(source, /currentPiUid\(\)/);
  assert.match(source, /payment\.user_uid/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB/);
  assert.match(source, /AlbukhrApi/);
  assert.match(source, /getAccessToken/);
});

test("project page loads API and recovery bridge before the page auth guard", () => {
  const authIndex = projectHtml.indexOf('src="js/core/pi-auth-core.js');
  const apiIndex = projectHtml.indexOf('src="js/core/albukhr-api-core.js');
  const recoveryIndex = projectHtml.indexOf('src="js/core/core-liquidity-incomplete-payment-recovery.js');
  const guardIndex = projectHtml.indexOf('src="js/core/page-auth-guard.js');
  assert.ok(authIndex >= 0 && apiIndex > authIndex && recoveryIndex > apiIndex && guardIndex > recoveryIndex);
});
