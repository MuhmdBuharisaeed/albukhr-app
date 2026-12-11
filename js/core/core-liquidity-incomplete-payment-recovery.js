/* ALBUKHR Mainnet Core Liquidity incomplete-payment recovery v1.2.
 * Additive bridge loaded after Pi Auth Core and ALBUKHR API Core.
 * It captures only Mainnet Core `add_liquidity` DTOs and uses trusted API routes.
 * Pi PaymentDTOs remain memory-only. Internal, External and Testnet flows are untouched.
 *
 * IMPORTANT API CONTRACT:
 * AlbukhrApi.post() returns the server response's `data` payload (not the
 * outer { success, network, data } envelope). Mainnet is enforced by the API
 * client before every request and again by the server routes. Therefore the
 * unwrapped payload must not be required to repeat the outer `network` field.
 */
(function (window) {
  "use strict";

  if (window.AlbukhrCoreLiquidityPaymentRecovery) return;

  const MAINNET = "mainnet";
  const ENGINE = "CORE_LIQUIDITY_V1";
  const ROUTES = Object.freeze({
    approve: "/api/core-liquidity-approve",
    complete: "/api/core-liquidity-complete",
    cancel: "/api/core-liquidity-cancel"
  });

  const pending = new Map();
  const active = new Map();
  let originalPiAuthenticate = null;
  let wrappedPiAuthenticate = null;

  function clean(value) {
    return String(value == null ? "" : value).trim();
  }

  function authCore() {
    return window.AlbukhrPiAuth || null;
  }

  function isMainnetCoreLiquidityPayment(payment) {
    const metadata = payment?.metadata;
    return Boolean(
      payment && typeof payment === "object" && !Array.isArray(payment) &&
      metadata && typeof metadata === "object" && !Array.isArray(metadata) &&
      clean(metadata.network).toLowerCase() === MAINNET &&
      clean(metadata.action).toLowerCase() === "add_liquidity" &&
      clean(metadata.project_type).toLowerCase() === "core" &&
      clean(metadata.engine) === ENGINE
    );
  }

  function api() {
    const client = window.AlbukhrApi;
    if (!client || typeof client.post !== "function") {
      throw new Error("Trusted ALBUKHR Mainnet API is unavailable for Core liquidity recovery.");
    }
    const auth = authCore();
    if (!auth || typeof auth.getNetwork !== "function" ||
        clean(auth.getNetwork()).toLowerCase() !== MAINNET ||
        typeof auth.getAccessToken !== "function" || !auth.getAccessToken()) {
      throw new Error("Verified Mainnet Pi authentication is required for Core liquidity recovery.");
    }
    return client;
  }

  function currentPiUid() {
    const auth = authCore();
    const user = typeof auth?.getCurrentUser === "function" ? auth.getCurrentUser() : null;
    return clean(user?.pi_uid);
  }

  function validatePayment(payment) {
    if (!isMainnetCoreLiquidityPayment(payment)) {
      throw new Error("This is not a supported Mainnet Core liquidity payment.");
    }

    const paymentId = clean(payment.identifier);
    const projectCode = clean(payment.metadata.project_code).toUpperCase();
    const piUid = clean(payment.user_uid);
    const amount = Number(payment.amount);
    const status = payment.status;

    if (!paymentId || paymentId.length > 200) throw new Error("Core liquidity payment has no valid Pi payment ID.");
    if (!projectCode || projectCode.length > 100) throw new Error("Core liquidity payment has no valid project code.");
    if (!piUid || piUid.length > 200) throw new Error("Core liquidity payment has no valid Pioneer identity.");
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) throw new Error("Core liquidity payment amount is invalid.");
    if (clean(payment.network).toLowerCase() !== "pi network" || clean(payment.direction).toLowerCase() !== "user_to_app") {
      throw new Error("Core liquidity recovery accepts only Mainnet Pi User-to-App payments.");
    }
    if (!status || typeof status !== "object" || Array.isArray(status)) {
      throw new Error("Core liquidity payment status flags are missing.");
    }
    for (const key of ["developer_approved", "transaction_verified", "developer_completed", "cancelled", "user_cancelled"]) {
      if (typeof status[key] !== "boolean") throw new Error(`Core liquidity payment status '${key}' is invalid.`);
    }

    const txid = clean(payment.transaction?.txid);
    const transactionVerified = status.transaction_verified === true || payment.transaction?.verified === true;
    const cancelled = status.cancelled === true || status.user_cancelled === true;
    if (status.failed === true && !cancelled) {
      throw new Error("Pi reports a failed payment without a confirmed cancellation. Manual reconciliation is required.");
    }
    if (cancelled && (status.developer_completed === true || transactionVerified || txid)) {
      throw new Error("Pi reports cancellation together with transaction evidence; manual reconciliation is required.");
    }

    return Object.freeze({ paymentId, projectCode, piUid, amount, txid, transactionVerified, cancelled });
  }

  function assertCancellation(result, details) {
    // AlbukhrApi.post() unwraps response.data. The server-side cancellation
    // route is Mainnet-only, while api() verifies the current Mainnet session
    // and token before sending the request. The inner RPC payload has no
    // requirement to duplicate the outer response's `network` property.
    if (!result || typeof result !== "object" || Array.isArray(result) ||
        result.success !== true ||
        clean(result.payment_id) !== details.paymentId ||
        !["cancelled", "not_bound"].includes(clean(result.state).toLowerCase()) ||
        result.verified_pi_cancellation !== true ||
        result.accounting_effect !== "none" ||
        result.stake_created !== false) {
      throw new Error("The trusted API did not confirm Core liquidity payment cancellation.");
    }
    return result;
  }

  async function recoverOne(payment) {
    const details = validatePayment(payment);
    const authenticatedPiUid = currentPiUid();
    if (!authenticatedPiUid || authenticatedPiUid !== details.piUid) {
      throw new Error("Core liquidity payment belongs to a different authenticated Pioneer.");
    }

    if (details.cancelled) {
      const result = await api().post(ROUTES.cancel, {
        payment_id: details.paymentId,
        project_code: details.projectCode,
        amount: details.amount
      });
      assertCancellation(result, details);
      return { payment_id: details.paymentId, state: result.state };
    }

    // The trusted server re-fetches Pi's DTO and verifies payer, project,
    // amount, recipient, readiness and the immutable receiving-wallet binding.
    const approval = await api().post(ROUTES.approve, {
      payment_id: details.paymentId,
      project_code: details.projectCode,
      amount: details.amount
    });
    if (!approval || clean(approval.payment_id) !== details.paymentId ||
        clean(approval.project_code).toUpperCase() !== details.projectCode ||
        !["bound", "settled"].includes(clean(approval.receiving_wallet_binding).toLowerCase())) {
      throw new Error("Trusted Core liquidity payment approval or immutable binding could not be confirmed.");
    }

    if (!details.txid || !details.transactionVerified) {
      throw new Error("Pi has not yet supplied a verified transaction ID. Core liquidity recovery remains pending.");
    }

    const completion = await api().post(ROUTES.complete, {
      payment_id: details.paymentId,
      project_code: details.projectCode,
      amount: details.amount,
      txid: details.txid
    });

    const settlement = completion?.settlement;
    const accountingEffect = completion?.accounting_effect || settlement?.accounting_effect;
    const stakeCreated = completion?.stake_created ?? settlement?.stake_created;

    // Do not inspect completion.network here: AlbukhrApi.post() deliberately
    // returns only the inner `data` object. Mainnet is enforced at the API
    // client boundary and by the Mainnet-only backend route itself.
    if (!completion ||
        clean(completion.payment_id) !== details.paymentId ||
        clean(completion.project_code).toUpperCase() !== details.projectCode ||
        clean(completion.receiving_wallet_binding).toLowerCase() !== "settled" ||
        accountingEffect !== "core_liquidity_only" ||
        stakeCreated !== false ||
        completion.completion?.status?.developer_completed !== true ||
        settlement?.success !== true) {
      throw new Error("Core liquidity settlement was not confirmed. Recovery remains pending.");
    }

    return { payment_id: details.paymentId, state: "settled" };
  }

  async function retryPending() {
    const auth = authCore();
    if (!auth || typeof auth.getNetwork !== "function" ||
        clean(auth.getNetwork()).toLowerCase() !== MAINNET ||
        typeof auth.getAccessToken !== "function" || !auth.getAccessToken() ||
        !currentPiUid()) return 0;

    let recovered = 0;
    for (const [paymentId, payment] of Array.from(pending.entries())) {
      if (clean(payment.user_uid) !== currentPiUid()) continue;

      let task = active.get(paymentId);
      if (!task) {
        task = recoverOne(payment);
        active.set(paymentId, task);
      }
      try {
        await task;
        pending.delete(paymentId);
        recovered += 1;
      } catch (error) {
        console.warn("ALBUKHR Core liquidity incomplete payment remains pending.", {
          payment_id: paymentId,
          message: error?.message || String(error)
        });
      } finally {
        if (active.get(paymentId) === task) active.delete(paymentId);
      }
    }
    return recovered;
  }

  function retryIfAuthenticated() {
    const auth = authCore();
    if (!auth || typeof auth.getNetwork !== "function" ||
        clean(auth.getNetwork()).toLowerCase() !== MAINNET ||
        typeof auth.getAccessToken !== "function" || !auth.getAccessToken() || !currentPiUid()) {
      return;
    }
    retryPending().catch(error => console.warn("Core liquidity recovery retry failed:", error));
  }

  function captureIncompletePayment(payment) {
    if (!isMainnetCoreLiquidityPayment(payment)) return false;
    const paymentId = clean(payment.identifier);
    if (!paymentId || paymentId.length > 200) {
      console.warn("Core liquidity incomplete payment was not queued because its Pi payment ID is missing or invalid.");
      return false;
    }
    // DTOs are memory-only; never persist payment data or tokens in browser storage.
    pending.set(paymentId, payment);
    // Pi may invoke the incomplete callback after auth-success. Retry here as
    // well as on the auth-success event so late callbacks are not stranded.
    retryIfAuthenticated();
    return true;
  }

  function installPiAuthenticateHook() {
    const auth = authCore();
    // Do not wrap the shared Pi SDK on Testnet or before the environment is known.
    if (!auth || typeof auth.getNetwork !== "function" ||
        clean(auth.getNetwork()).toLowerCase() !== MAINNET) return false;

    const pi = window.Pi;
    if (!pi || typeof pi.authenticate !== "function") return false;
    if (wrappedPiAuthenticate && pi.authenticate === wrappedPiAuthenticate) return true;

    originalPiAuthenticate = pi.authenticate;
    wrappedPiAuthenticate = function (scopes, onIncompletePaymentFound) {
      const callback = function (payment) {
        // Core Liquidity has its own safe recovery path. Do not pass its DTO to
        // Pi Auth Core's core_investment-only callback (which treats it as an
        // unrelated payment and logs the complete DTO). All other payment
        // categories retain the original callback unchanged.
        if (isMainnetCoreLiquidityPayment(payment)) {
          captureIncompletePayment(payment);
          return;
        }
        if (typeof onIncompletePaymentFound === "function") {
          return onIncompletePaymentFound.apply(this, arguments);
        }
      };
      return originalPiAuthenticate.call(this, scopes, callback);
    };
    Object.defineProperty(wrappedPiAuthenticate, "__albukhrCoreLiquidityRecovery", { value: true });
    pi.authenticate = wrappedPiAuthenticate;
    return pi.authenticate === wrappedPiAuthenticate;
  }

  const auth = authCore();
  const isMainnet = Boolean(auth && typeof auth.getNetwork === "function" &&
    clean(auth.getNetwork()).toLowerCase() === MAINNET);
  if (isMainnet && !installPiAuthenticateHook()) {
    console.warn("ALBUKHR Core liquidity recovery could not attach to the Mainnet Pi SDK authentication callback.");
  }

  window.addEventListener("albukhr:auth-success", retryIfAuthenticated);

  window.AlbukhrCoreLiquidityPaymentRecovery = Object.freeze({
    retryPending,
    captureIncompletePayment,
    recoverOne,
    pendingCount: () => pending.size
  });
})(window);
