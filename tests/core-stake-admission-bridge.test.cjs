"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const bridgePath = path.join(root, "js/core-stake-admission-bridge.js");
const policyPath = path.join(root, "js/staking-policy-acceptance.js");
const bridgeSource = fs.readFileSync(bridgePath, "utf8");
const policySource = fs.readFileSync(policyPath, "utf8");
const projectHtmlPath = path.join(root, "project.html");
const projectHtml = fs.existsSync(projectHtmlPath)
  ? fs.readFileSync(projectHtmlPath, "utf8")
  : fs.readFileSync(path.join(__dirname, "fixtures/project-script-order.html"), "utf8");

const IDS = Object.freeze({
  project: "10000000-0000-4000-8000-000000000001",
  term: "20000000-0000-4000-8000-000000000002",
  acceptance: "30000000-0000-4000-8000-000000000003",
  admission: "40000000-0000-4000-8000-000000000004",
  request: "50000000-0000-4000-8000-000000000005",
});
const TERM_HASH = "a".repeat(64);
const POLICY_HASH = "b".repeat(64);

function createHarness({ enabled = true, projectType = "core", corruptReservation = false, simulateCancel = false, simulateErrorWithPayment = false } = {}) {
  const events = [];
  let sdkPayload = null;
  let acceptanceCount = 0;
  let releasePayload = null;
  const beforeHooks = new Set();
  const afterHooks = new Set();
  const acceptance = {
    acceptance_id: IDS.acceptance,
    term_hash: TERM_HASH,
    policy_hash: POLICY_HASH,
    policy_revision: "1.0",
    project_id: IDS.project,
    project_code: "AZMAN-4080",
    term_version_id: IDS.term,
  };

  const api = {
    async get(pathname) {
      events.push(`GET ${pathname}`);
      assert.equal(pathname, "/api/core-stake-admission/status");
      return { enabled, network: "mainnet", asset_code: "PI", contract_version: "core_stake_admission_v1" };
    },
    async post(pathname, payload) {
      events.push(`POST ${pathname}`);
      if (pathname === "/api/core-stake-admission/reserve") {
        assert.equal(payload.acceptance_id, IDS.acceptance);
        return {
          admission_id: IDS.admission,
          state: "reserved",
          network: corruptReservation ? "testnet" : "mainnet",
          asset_code: "PI",
          project_id: IDS.project,
          project_code: "AZMAN-4080",
          payer_pi_uid: "verified-mainnet-pi-uid",
          amount: payload.amount,
          duration_days: payload.duration,
          term_version_id: IDS.term,
          acceptance_id: payload.acceptance_id,
          term_hash: TERM_HASH,
          policy_revision: "1.0",
          policy_hash: POLICY_HASH,
          expires_at: new Date(Date.now() + 60_000).toISOString(),
          request_id: payload.request_id,
        };
      }
      if (pathname === "/api/core-stake-admission/mark-uncertain") {
        assert.equal(payload.admission_id, IDS.admission);
        assert.equal(payload.acceptance_id, IDS.acceptance);
        return { admission_id: IDS.admission, state: "uncertain", network: "mainnet" };
      }
      if (pathname === "/api/core-stake-admission/reconcile-release") {
        releasePayload = payload;
        return {
          admission_id: payload.admission_id,
          payment_id: payload.payment_id,
          state: "released",
          network: "mainnet",
        };
      }
      throw new Error(`Unexpected API route ${pathname}`);
    },
  };

  const pi = {
    createPayment(paymentData, callbacks) {
      events.push("PI.createPayment");
      sdkPayload = paymentData;
      if (simulateCancel) {
        Promise.resolve().then(() => callbacks.onCancel("pi-payment-cancelled-001"));
      } else if (simulateErrorWithPayment) {
        Promise.resolve().then(() => callbacks.onError(new Error("Pi payment failed."), {
          identifier: "pi-payment-failed-001",
          metadata: paymentData.metadata,
        }));
      } else {
        Promise.resolve().then(() => callbacks.onReadyForServerCompletion("pi-payment-001", "pi-tx-001"));
      }
      return undefined;
    },
  };

  // Test the same hook contract the real policy module exposes. Its wrapper
  // records acceptance once, awaits pre-stake hooks, installs acceptance
  // metadata, calls the existing staking method, then runs cleanup hooks.
  const acceptanceBridge = {
    registerBeforeStakeOperation(callback) {
      beforeHooks.add(callback);
      return () => beforeHooks.delete(callback);
    },
    registerAfterStakeOperation(callback) {
      afterHooks.add(callback);
      return () => afterHooks.delete(callback);
    },
    async recordAcceptance() {
      acceptanceCount += 1;
      events.push("POLICY.acceptance");
      return { ...acceptance };
    },
  };

  const originalAddStake = async function (input) {
    events.push("EXISTING.addStake");
    return new Promise((resolve, reject) => {
      pi.createPayment({
        amount: Number(input.amount),
        memo: "ALBUKHR AZMAN-4080 investment",
        metadata: {
          network: "mainnet",
          action: "core_investment",
          project_code: "AZMAN-4080",
          duration: Number(input.duration),
          term_version_id: IDS.term,
        },
      }, {
        onReadyForServerCompletion(paymentId, txid) {
          resolve({ success: true, paymentId, txid });
        },
        onCancel(paymentId) {
          reject(new Error(`Pi payment cancelled: ${paymentId}`));
        },
        onError: reject,
      });
    });
  };

  const window = {
    document: { readyState: "complete" },
    crypto: { randomUUID: () => IDS.request },
    AlbukhrApi: api,
    Pi: pi,
    AlbukhrPiAuth: {
      async ensurePiAuth() {
        return { pi_uid: "verified-mainnet-pi-uid", network: "mainnet" };
      },
    },
    AlbukhrProjectPage: {
      async resolveProject() {
        return {
          id: IDS.project,
          project_id: IDS.project,
          project_code: "AZMAN-4080",
          project_type: projectType,
          network: "mainnet",
          status: "active",
        };
      },
    },
    AlbukhrStakingPolicyAcceptance: acceptanceBridge,
  };

  window.addStake = async function (input) {
    const accepted = await acceptanceBridge.recordAcceptance(input);
    const context = Object.freeze({ input, acceptance: accepted });
    try {
      for (const callback of [...beforeHooks]) await callback(context);
      const originalCreatePayment = pi.createPayment;
      pi.createPayment = function (paymentData, callbacks) {
        const metadata = {
          ...(paymentData?.metadata || {}),
          acceptance_id: accepted.acceptance_id,
          term_hash: accepted.term_hash,
          policy_hash: accepted.policy_hash,
          policy_revision: accepted.policy_revision,
        };
        return originalCreatePayment.call(pi, { ...paymentData, metadata }, callbacks);
      };
      try {
        return await originalAddStake.call(this, input);
      } finally {
        pi.createPayment = originalCreatePayment;
      }
    } finally {
      for (const callback of [...afterHooks]) await callback(context);
    }
  };

  vm.runInNewContext(bridgeSource, {
    window,
    console,
    Date,
    Map,
    Promise,
    String,
    Number,
    Error,
    Object,
    Array,
  });

  return {
    window,
    events,
    get sdkPayload() { return sdkPayload; },
    get acceptanceCount() { return acceptanceCount; },
    get releasePayload() { return releasePayload; },
  };
}

test("Core flow uses one acceptance ID for reservation and Pi metadata", async () => {
  const h = createHarness({ enabled: true, projectType: "core" });
  const result = await h.window.addStake({ project: "Azman", amount: 12.5, duration: 90 });

  assert.deepEqual(result, { success: true, paymentId: "pi-payment-001", txid: "pi-tx-001" });
  assert.equal(h.acceptanceCount, 1);
  assert.ok(h.sdkPayload);
  assert.equal(h.sdkPayload.metadata.acceptance_id, IDS.acceptance);
  assert.equal(h.sdkPayload.metadata.core_stake_admission_id, IDS.admission);
  assert.equal(h.sdkPayload.metadata.core_stake_admission_version, "v1");
  assert.equal(h.sdkPayload.metadata.network, "mainnet");
  assert.equal(h.sdkPayload.metadata.action, "core_investment");

  const reserveIndex = h.events.indexOf("POST /api/core-stake-admission/reserve");
  const uncertainIndex = h.events.indexOf("POST /api/core-stake-admission/mark-uncertain");
  const piIndex = h.events.indexOf("PI.createPayment");
  assert.ok(reserveIndex >= 0 && uncertainIndex > reserveIndex && piIndex > uncertainIndex);
});

test("Pi cancellation is reconciled by payment ID before the Core operation finishes", async () => {
  const h = createHarness({ enabled: true, projectType: "core", simulateCancel: true });
  await assert.rejects(
    h.window.addStake({ project: "Azman", amount: 12.5, duration: 90 }),
    /Pi payment cancelled: pi-payment-cancelled-001/
  );
  assert.equal(h.releasePayload.payment_id, "pi-payment-cancelled-001");
  assert.equal(h.releasePayload.admission_id, IDS.admission);
  assert.ok(h.events.indexOf("POST /api/core-stake-admission/reconcile-release") > h.events.indexOf("PI.createPayment"));
});

test("Pi error with a matching Mainnet Core PaymentDTO is reconciled", async () => {
  const h = createHarness({ enabled: true, projectType: "core", simulateErrorWithPayment: true });
  await assert.rejects(
    h.window.addStake({ project: "Azman", amount: 12.5, duration: 90 }),
    /Pi payment failed/
  );
  assert.equal(h.releasePayload.payment_id, "pi-payment-failed-001");
  assert.equal(h.releasePayload.admission_id, IDS.admission);
});

test("feature flag off preserves the prior policy-accepted staking flow", async () => {
  const h = createHarness({ enabled: false, projectType: "core" });
  const result = await h.window.addStake({ project: "Azman", amount: 12.5, duration: 90 });
  assert.equal(result.success, true);
  assert.equal(h.acceptanceCount, 1);
  assert.equal(h.events.some((event) => event.includes("/reserve")), false);
  assert.equal(h.events.some((event) => event.includes("mark-uncertain")), false);
  assert.equal(h.sdkPayload.metadata.acceptance_id, IDS.acceptance);
  assert.equal(h.sdkPayload.metadata.core_stake_admission_id, undefined);
});

test("Internal staking bypasses Core admission API calls", async () => {
  const h = createHarness({ enabled: true, projectType: "internal" });
  const result = await h.window.addStake({ project: "InternalProject", amount: 3, duration: 90 });
  assert.equal(result.success, true);
  assert.equal(h.acceptanceCount, 1);
  assert.equal(h.events.some((event) => event.startsWith("GET ")), false);
  assert.equal(h.events.some((event) => event.startsWith("POST ")), false);
});

test("mismatched Mainnet reservation is rejected before the existing staking method or Pi SDK", async () => {
  const h = createHarness({ enabled: true, projectType: "core", corruptReservation: true });
  await assert.rejects(
    h.window.addStake({ project: "Azman", amount: 12.5, duration: 90 }),
    /Mainnet PI admission/
  );
  assert.equal(h.acceptanceCount, 1);
  assert.equal(h.sdkPayload, null);
  assert.equal(h.events.includes("EXISTING.addStake"), false);
  assert.equal(h.events.some((event) => event.includes("mark-uncertain")), false);
});

test("policy acceptance exposes pre- and post-stake hook registration", () => {
  assert.match(policySource, /function registerBeforeStakeOperation\(callback\)/);
  assert.match(policySource, /function registerAfterStakeOperation\(callback\)/);
  assert.match(policySource, /await runHooks\(beforeStakeOperationHooks, hookContext\)/);
  assert.match(policySource, /registerBeforeStakeOperation,/);
  assert.match(policySource, /registerAfterStakeOperation,/);
});

test("project.html loads admission bridge after the existing policy-acceptance script", () => {
  const staking = projectHtml.indexOf('src="js/staking.js');
  const internal = projectHtml.indexOf('src="js/internal-staking.js');
  const policy = projectHtml.indexOf('src="js/staking-policy-acceptance.js');
  const admission = projectHtml.indexOf('src="js/core-stake-admission-bridge.js?v=3"');
  assert.ok(staking >= 0 && internal > staking && policy > internal && admission > policy);
});

test("App admission bridge has no browser financial-state storage dependency", () => {
  assert.doesNotMatch(bridgeSource, /localStorage|sessionStorage|indexedDB/);
  assert.match(bridgeSource, /mark-uncertain/);
  assert.match(bridgeSource, /core_stake_admission_id/);
  assert.doesNotMatch(bridgeSource, /recordAcceptance\s*\(/);
  assert.doesNotMatch(bridgeSource, /window\.addStake\s*=/);
  assert.match(projectHtml, /staking-policy-acceptance\.js\?v=2/);
  assert.match(bridgeSource, /reconcile-release/);
  assert.match(projectHtml, /core-stake-admission-bridge\.js\?v=3/);
});
