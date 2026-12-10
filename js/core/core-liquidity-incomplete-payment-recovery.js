/* ALBUKHR Mainnet Core Liquidity incomplete-payment recovery v1.
 * Additive bridge loaded after Pi Auth Core on project.html.
 * It captures only Mainnet Core `add_liquidity` DTOs and uses trusted API routes.
 * Pi PaymentDTOs remain memory-only. Internal, External and Testnet flows are untouched.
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
    const auth = window.AlbukhrPiAuth;
    if (!auth || typeof auth.getNetwork !== "function" || auth.getNetwork() !== MAINNET ||
        typeof auth.getAccessToken !== "function" || !auth.getAccessToken()) {
      throw new Error("Verified Mainnet Pi authentication is required for Core liquidity recovery.");
    }
    return client;
  }

  function currentPiUid() {
    const auth = window.AlbukhrPiAuth;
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
    if (cancelled && (status.developer_completed === true || transactionVerified || txid)) {
      throw new Error("Pi reports cancellation together with transaction evidence; manual reconciliation is required.");
    }

    return Object.freeze({
      paymentId,
      projectCode,
      piUid,
      amount,
      txid,
      transactionVerified,
      cancelled
    });
  }

  function assertCancellation(result, details) {
    if (!result || typeof result !== "object" || Array.isArray(result) ||
        clean(result.network).toLowerCase() !== MAINNET ||
        clean(result.payment_id) !== details.paymentId ||
        !["cancelled", "not_bound"].includes(clean(result.state).toLowerCase()) ||
        result.verified_pi_cancellation !== true || result.accounting_effect !== "none") {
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

    // Approval is idempotent. The trusted server re-fetches the Pi PaymentDTO
    // and verifies payer, project, amount, receiver and immutable wallet binding.
    const approval = await api().post(ROUTES.approve, {
      payment_id: details.paymentId,
      project_code: details.projectCode,
      amount: details.amount
    });
    if (!approval || clean(approval.payment_id) !== details.paymentId ||
        clean(approval.project_code).toUpperCase() !== details.projectCode) {
      throw new Error("Trusted Core liquidity payment approval could not be confirmed.");
    }

    if (!details.txid || !details.transactionVerified) {
      // Leave the item queued. A later Pi authentication callback can retry it.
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
    if (!completion || clean(completion.network).toLowerCase() !== MAINNET ||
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
    const auth = window.AlbukhrPiAuth;
    if (!auth || typeof auth.getNetwork !== "function" || auth.getNetwork() !== MAINNET || !currentPiUid()) return 0;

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

  function captureIncompletePayment(payment) {
    if (!isMainnetCoreLiquidityPayment(payment)) return;
    const paymentId = clean(payment.identifier);
    if (!paymentId) {
      console.warn("Core liquidity incomplete payment was not queued because its Pi payment ID is missing.");
      return;
    }
    // Store only in page memory. Never persist PaymentDTOs or tokens in browser storage.
    pending.set(paymentId, payment);
  }

  function installPiAuthenticateHook() {
    const pi = window.Pi;
    if (!pi || typeof pi.authenticate !== "function") return false;
    if (wrappedPiAuthenticate && pi.authenticate === wrappedPiAuthenticate) return true;

    originalPiAuthenticate = pi.authenticate;
    wrappedPiAuthenticate = function (scopes, onIncompletePaymentFound) {
      const callback = function (payment) {
        try {
          if (typeof onIncompletePaymentFound === "function") {
            onIncompletePaymentFound.apply(this, arguments);
          }
        } finally {
          captureIncompletePayment(payment);
        }
      };
      return originalPiAuthenticate.call(this, scopes, callback);
    };
    Object.defineProperty(wrappedPiAuthenticate, "__albukhrCoreLiquidityRecovery", { value: true });
    pi.authenticate = wrappedPiAuthenticate;
    return pi.authenticate === wrappedPiAuthenticate;
  }

  if (!installPiAuthenticateHook()) {
    console.warn("ALBUKHR Core liquidity recovery could not attach to the Pi SDK authentication callback.");
  }

  window.addEventListener("albukhr:auth-success", function () {
    retryPending().catch(error => console.warn("Core liquidity recovery retry failed:", error));
  });

  window.AlbukhrCoreLiquidityPaymentRecovery = Object.freeze({
    retryPending,
    captureIncompletePayment,
    recoverOne,
    pendingCount: () => pending.size
  });
})(window);
