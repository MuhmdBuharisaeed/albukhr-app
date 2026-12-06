"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const bridgePath = path.join(__dirname, "../js/core-stake-admission-bridge.js");
const bridgeSource = fs.readFileSync(bridgePath, "utf8");
const projectHtml = fs.readFileSync(path.join(__dirname, "../project.html"), "utf8");

const IDS = Object.freeze({
  project: "10000000-0000-4000-8000-000000000001",
  term: "20000000-0000-4000-8000-000000000002",
  acceptance: "30000000-0000-4000-8000-000000000003",
  admission: "40000000-0000-4000-8000-000000000004",
  request: "50000000-0000-4000-8000-000000000005",
});
const TERM_HASH = "a".repeat(64);
const POLICY_HASH = "b".repeat(64);

function createHarness({ enabled = true, projectType = "core", corruptReservation = false } = {}) {
  const events = [];
  let sdkPayload = null;
  let originalCallCount = 0;
  const api = {
    async get(pathname) {
      events.push(`GET ${pathname}`);
      assert.equal(pathname, "/api/core-stake-admission/status");
      return { enabled, network: "mainnet", asset_code: "PI", contract_version: "core_stake_admission_v1" };
    },
    async post(pathname, payload) {
      events.push(`POST ${pathname}`);
      if (pathname === "/api/core-stake-admission/reserve") {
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
          acceptance_id: IDS.acceptance,
          term_hash: TERM_HASH,
          policy_revision: "1.0",
          policy_hash: POLICY_HASH,
          expires_at: new Date(Date.now() + 60_000).toISOString(),
          request_id: payload.request_id,
        };
      }
      if (pathname === "/api/core-stake-admission/mark-uncertain") {
        assert.equal(payload.admission_id, IDS.admission);
        return { admission_id: IDS.admission, state: "uncertain", network: "mainnet" };
      }
      throw new Error(`Unexpected API route ${pathname}`);
    },
  };

  const pi = {
    createPayment(paymentData, callbacks) {
      events.push("PI.createPayment");
      sdkPayload = paymentData;
      Promise.resolve().then(() => callbacks.onReadyForServerCompletion("pi-payment-001", "pi-tx-001"));
      return undefined;
    },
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
    AlbukhrStakingPolicyAcceptance: {
      async recordAcceptance() {
        events.push("POLICY.acceptance");
        return {
          acceptance_id: IDS.acceptance,
          term_hash: TERM_HASH,
          policy_hash: POLICY_HASH,
          policy_revision: "1.0",
          project_id: IDS.project,
          project_code: "AZMAN-4080",
          term_version_id: IDS.term,
        };
      },
    },
    addStake: async function (input) {
      originalCallCount += 1;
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
          onError: reject,
        });
      });
    },
  };

  vm.runInNewContext(bridgeSource, { window, console, Date, Map, Promise, String, Number, Error, Object, Array });

  return {
    window,
    events,
    get sdkPayload() { return sdkPayload; },
    get originalCallCount() { return originalCallCount; },
  };
}

test("Core flow reserves and marks uncertain before the Pi SDK is invoked", async () => {
  const h = createHarness({ enabled: true, projectType: "core" });
  const result = await h.window.addStake({ project: "Azman", amount: 12.5, duration: 90 });

  assert.deepEqual(result, { success: true, paymentId: "pi-payment-001", txid: "pi-tx-001" });
  assert.equal(h.originalCallCount, 1);
  assert.ok(h.sdkPayload);
  assert.equal(h.sdkPayload.metadata.core_stake_admission_id, IDS.admission);
  assert.equal(h.sdkPayload.metadata.core_stake_admission_version, "v1");
  assert.equal(h.sdkPayload.metadata.network, "mainnet");
  assert.equal(h.sdkPayload.metadata.action, "core_investment");

  const reserveIndex = h.events.indexOf("POST /api/core-stake-admission/reserve");
  const uncertainIndex = h.events.indexOf("POST /api/core-stake-admission/mark-uncertain");
  const piIndex = h.events.indexOf("PI.createPayment");
  assert.ok(reserveIndex >= 0 && uncertainIndex > reserveIndex && piIndex > uncertainIndex);
});

test("feature flag off preserves the prior staking call without reserving", async () => {
  const h = createHarness({ enabled: false, projectType: "core" });
  const result = await h.window.addStake({ project: "Azman", amount: 12.5, duration: 90 });
  assert.equal(result.success, true);
  assert.equal(h.originalCallCount, 1);
  assert.equal(h.events.some((event) => event.includes("/reserve")), false);
  assert.equal(h.events.some((event) => event.includes("mark-uncertain")), false);
  assert.equal(h.sdkPayload.metadata.core_stake_admission_id, undefined);
});

test("Internal staking bypasses the Core admission bridge", async () => {
  const h = createHarness({ enabled: true, projectType: "internal" });
  const result = await h.window.addStake({ project: "InternalProject", amount: 3, duration: 90 });
  assert.equal(result.success, true);
  assert.equal(h.originalCallCount, 1);
  assert.equal(h.events.some((event) => event.startsWith("GET ")), false);
  assert.equal(h.events.some((event) => event.startsWith("POST ")), false);
});

test("mismatched reservation is rejected before the existing staking method or Pi SDK", async () => {
  const h = createHarness({ enabled: true, projectType: "core", corruptReservation: true });
  const result = await h.window.addStake({ project: "Azman", amount: 12.5, duration: 90 });
  assert.equal(typeof result.error, "string");
  assert.equal(h.originalCallCount, 0);
  assert.equal(h.sdkPayload, null);
  assert.equal(h.events.some((event) => event.includes("mark-uncertain")), false);
});


test("project.html loads admission bridge after the existing staking and policy-acceptance scripts", () => {
  const staking = projectHtml.indexOf('src="js/staking.js');
  const internal = projectHtml.indexOf('src="js/internal-staking.js');
  const policy = projectHtml.indexOf('src="js/staking-policy-acceptance.js');
  const admission = projectHtml.indexOf('src="js/core-stake-admission-bridge.js?v=1"');
  assert.ok(staking >= 0 && internal > staking && policy > internal && admission > policy);
});

test("App admission bridge has no browser financial-state storage dependency", () => {
  assert.doesNotMatch(bridgeSource, /localStorage|sessionStorage|indexedDB/);
  assert.match(bridgeSource, /mark-uncertain/);
  assert.match(bridgeSource, /core_stake_admission_id/);
});
