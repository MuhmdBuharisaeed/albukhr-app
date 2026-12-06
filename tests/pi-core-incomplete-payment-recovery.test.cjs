"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const authSource = fs.readFileSync(path.join(__dirname, "..", "js", "core", "pi-auth-core.js"), "utf8");
const bridgeSource = fs.readFileSync(path.join(__dirname, "..", "js", "core-stake-admission-bridge.js"), "utf8");

const IDS = Object.freeze({
  admission: "40000000-0000-4000-8000-000000000004",
  term: "20000000-0000-4000-8000-000000000002",
  acceptance: "30000000-0000-4000-8000-000000000003",
});

function paymentFixture(overrides = {}) {
  return {
    identifier: "pi-incomplete-core-001",
    user_uid: "pi-user-1",
    amount: 12.5,
    network: "Pi Network",
    direction: "user_to_app",
    status: {
      developer_approved: false,
      transaction_verified: true,
      developer_completed: false,
      cancelled: false,
      user_cancelled: false,
    },
    transaction: {
      txid: "mainnet-txid-001",
      verified: true,
      _link: "https://minepi.com/tx/mainnet-txid-001",
    },
    metadata: {
      network: "mainnet",
      action: "core_investment",
      core_stake_admission_id: IDS.admission,
      core_stake_admission_version: "v1",
      project_code: "AZMAN-4080",
      duration: 90,
      term_version_id: IDS.term,
      acceptance_id: IDS.acceptance,
    },
    ...overrides,
  };
}

function makeHarness({ payment = paymentFixture(), failCompletionOnce = false, network = "mainnet" } = {}) {
  const requests = [];
  let failCompletion = failCompletionOnce;
  const user = { uid: "pi-user-1", username: "tester", wallet_address: "GTEST" };

  const window = {
    AlbukhrPiBrowserGuard: { requirePiBrowser() { return true; } },
    ALBukhrEnvironment: {
      isKnown: () => true,
      getNetwork: () => network,
      getName: () => network === "mainnet" ? "Mainnet" : "Testnet",
      getKey: () => network,
      getAppUrl: () => "https://app.albukhr.com",
      getSupabaseUrl: () => "https://example.supabase.co",
    },
    ALBUKHR_SUPABASE: { isNetwork: (value) => value === network },
    Pi: {
      init: async () => true,
      authenticate: async (_scopes, onIncompletePaymentFound) => {
        if (payment) onIncompletePaymentFound(payment);
        return { accessToken: "pi-access-token-test", user };
      },
    },
    navigator: { userAgent: "Pi Browser" },
    setTimeout,
    clearTimeout,
    AbortController: undefined,
    dispatchEvent() {},
  };

  async function mockFetch(url, options = {}) {
    const body = options.body ? JSON.parse(options.body) : null;
    requests.push({ url: String(url), method: options.method || "GET", headers: options.headers, body });

    if (String(url).endsWith("/api/identity/login")) {
      return jsonResponse(200, {
        success: true,
        network: "mainnet",
        pi_uid: "pi-user-1",
        user_id: "10000000-0000-4000-8000-000000000001",
        username: "tester",
      });
    }
    if (String(url).endsWith("/api/pi-payment-approve")) {
      return jsonResponse(200, { success: true, data: { payment_id: body.payment_id, approval: { approved: true } } });
    }
    if (String(url).endsWith("/api/pi-payment-complete")) {
      if (failCompletion) {
        failCompletion = false;
        return jsonResponse(502, { success: false, error: "temporary completion failure" });
      }
      return jsonResponse(200, {
        success: true,
        data: {
          completion: { identifier: body.payment_id, status: { developer_completed: true } },
          stake: { id: "stake-001", payment_id: body.payment_id },
        },
      });
    }
    if (String(url).endsWith("/api/core-stake-admission/reconcile-release")) {
      return jsonResponse(200, {
        success: true,
        data: { admission_id: body.admission_id, payment_id: body.payment_id, state: "released", network: "mainnet" },
      });
    }
    throw new Error(`Unexpected request URL: ${url}`);
  }

  const document = {
    scripts: [],
    documentElement: { removeAttribute() {} },
  };
  const sandbox = {
    window,
    document,
    fetch: mockFetch,
    CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    console: { info() {}, warn() {}, error() {} },
    URL,
    Promise,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    setTimeout,
    clearTimeout,
  };
  vm.runInNewContext(authSource, sandbox, { filename: "pi-auth-core.js" });

  return { auth: window.AlbukhrPiAuth, requests, window };
}

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() { return payload; },
  };
}

test("Mainnet Core incomplete payment is approved and completed from its server-verified PaymentDTO", async () => {
  const h = makeHarness();
  await h.auth.ensurePiAuth();
  await h.auth.retryPendingCoreIncompletePayments();

  const routes = h.requests.map((request) => new URL(request.url).pathname);
  assert.deepEqual(routes, [
    "/api/identity/login",
    "/api/pi-payment-approve",
    "/api/pi-payment-complete",
  ]);
  const approval = h.requests[1].body;
  const completion = h.requests[2].body;
  assert.equal(approval.payment_id, "pi-incomplete-core-001");
  assert.equal(approval.project_code, "AZMAN-4080");
  assert.equal(approval.amount, 12.5);
  assert.equal(approval.duration, 90);
  assert.equal(approval.term_version_id, IDS.term);
  assert.equal(approval.acceptance_id, IDS.acceptance);
  assert.equal(completion.txid, "mainnet-txid-001");
  assert.equal(completion.payment_id, approval.payment_id);
  assert.equal(JSON.stringify(approval).includes("pi-access-token-test"), false);
  assert.equal(JSON.stringify(completion).includes("transaction"), false);
});

test("a Pi-completed PaymentDTO can still be reconciled through the trusted Core settlement endpoint", async () => {
  const payment = paymentFixture({ status: { developer_approved: true, transaction_verified: true, developer_completed: true, cancelled: false, user_cancelled: false } });
  const h = makeHarness({ payment });
  await h.auth.ensurePiAuth();
  await h.auth.retryPendingCoreIncompletePayments();
  assert.equal(h.requests.some((r) => r.url.endsWith("/api/pi-payment-approve")), true);
  assert.equal(h.requests.some((r) => r.url.endsWith("/api/pi-payment-complete")), true);
});

test("failed recovery remains queued and a subsequent retry can complete it", async () => {
  const h = makeHarness({ failCompletionOnce: true });
  await h.auth.ensurePiAuth();
  // Let the automatic post-auth retry finish its deliberately failed attempt.
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(h.requests.filter((r) => r.url.endsWith("/api/pi-payment-complete")).length, 1);
  await h.auth.retryPendingCoreIncompletePayments();
  assert.equal(h.requests.filter((r) => r.url.endsWith("/api/pi-payment-complete")).length, 2);
});

test("Internal/External and other non-Core incomplete payments do not enter Core recovery", async () => {
  const payment = paymentFixture({ metadata: { network: "mainnet", action: "external_project_funding" } });
  const h = makeHarness({ payment });
  await h.auth.ensurePiAuth();
  await h.auth.retryPendingCoreIncompletePayments();
  assert.equal(h.requests.some((r) => r.url.endsWith("/api/pi-payment-approve")), false);
  assert.equal(h.requests.some((r) => r.url.endsWith("/api/pi-payment-complete")), false);
});

test("Pi-confirmed cancelled Core payment is released through the trusted API route", async () => {
  const payment = paymentFixture({ status: { cancelled: true, user_cancelled: false, developer_completed: false } });
  const h = makeHarness({ payment });
  await h.auth.ensurePiAuth();
  await h.auth.retryPendingCoreIncompletePayments();
  const release = h.requests.find((r) => r.url.endsWith("/api/core-stake-admission/reconcile-release"));
  assert.ok(release);
  assert.deepEqual(release.body, { payment_id: "pi-incomplete-core-001", admission_id: IDS.admission });
  assert.equal(h.requests.some((r) => r.url.endsWith("/api/pi-payment-complete")), false);
});

test("Core incomplete payment without transaction ID stays pending and cannot be falsely completed", async () => {
  const payment = paymentFixture({ transaction: null });
  const h = makeHarness({ payment });
  await h.auth.ensurePiAuth();
  await assert.rejects(h.auth.retryPendingCoreIncompletePayments(), /no blockchain transaction ID/i);
  assert.equal(h.requests.some((r) => r.url.endsWith("/api/pi-payment-complete")), false);
});

test("Testnet never calls Mainnet identity or Core recovery endpoints", async () => {
  const h = makeHarness({ network: "testnet", payment: paymentFixture() });
  await assert.rejects(h.auth.ensurePiAuth(), /Mainnet identity API cannot be used from Testnet/i);
  assert.equal(h.requests.length, 0);
});

test("Core Admission bridge waits for pending incomplete Core payment recovery before reservation", () => {
  assert.match(bridgeSource, /retryPendingCoreIncompletePayments\(\)/);
  assert.match(bridgeSource, /await window\.AlbukhrPiAuth\.retryPendingCoreIncompletePayments\(\)/);
  assert.match(bridgeSource, /projectType !== "core"/);
});

test("Auth Core recovery is memory-only and never persists payment DTOs or tokens", () => {
  assert.match(authSource, /pendingCoreIncompletePayments = new Map\(\)/);
  assert.doesNotMatch(authSource, /localStorage|sessionStorage|indexedDB/);
  assert.match(authSource, /credentials: "omit"/);
  assert.match(authSource, /retryPendingCoreIncompletePayments/);
});
