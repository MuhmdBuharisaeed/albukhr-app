/* ALBUKHR Core Stake Admission Bridge v1.1.
 * Loaded after js/staking-policy-acceptance.js on project.html.
 * Reserves admission from the exact acceptance already recorded by the
 * policy-acceptance wrapper. It never creates a second acceptance record.
 * No financial/admission state is written to browser storage.
 */
(function (window) {
  "use strict";

  if (window.AlbukhrCoreStakeAdmissionBridge) return;

  const ROUTES = Object.freeze({
    status: "/api/core-stake-admission/status",
    reserve: "/api/core-stake-admission/reserve",
    uncertain: "/api/core-stake-admission/mark-uncertain",
    release: "/api/core-stake-admission/reconcile-release",
  });
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const pendingRequestIds = new Map();
  let currentAdmission = null;
  let originalPiCreatePayment = null;
  let guardedPiCreatePayment = null;
  let bridgeBusy = false;
  let unregisterBeforeHook = null;
  let unregisterAfterHook = null;

  function clean(value) {
    return String(value == null ? "" : value).trim();
  }

  function fail(message) {
    throw new Error(message || "Core investment admission could not be confirmed.");
  }

  function api() {
    if (!window.AlbukhrApi || typeof window.AlbukhrApi.get !== "function" || typeof window.AlbukhrApi.post !== "function") {
      fail("The trusted ALBUKHR Mainnet API is unavailable. No Pi payment was started.");
    }
    return window.AlbukhrApi;
  }

  async function resolveProject(input) {
    if (window.AlbukhrProjectPage && typeof window.AlbukhrProjectPage.resolveProject === "function") {
      return window.AlbukhrProjectPage.resolveProject();
    }
    if (typeof window.getProjectConfig === "function") {
      return window.getProjectConfig(input?.project);
    }
    fail("The authoritative project configuration is unavailable. No Pi payment was started.");
  }

  function amountNumber(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) {
      fail("The Core investment amount is invalid. No Pi payment was started.");
    }
    return amount;
  }

  function getRequestId(key) {
    let value = pendingRequestIds.get(key);
    if (!value) {
      if (!window.crypto || typeof window.crypto.randomUUID !== "function") {
        fail("This browser cannot create a secure admission request ID. Update Pi Browser and try again.");
      }
      value = window.crypto.randomUUID();
      pendingRequestIds.set(key, value);
    }
    return value;
  }

  function assertReservation(reservation, expected, user, requestId) {
    if (!reservation || typeof reservation !== "object" || Array.isArray(reservation)) {
      fail("The API did not return a valid Core admission reservation.");
    }
    if (!UUID.test(clean(reservation.admission_id))) fail("The Core admission ID is invalid.");
    if (clean(reservation.state).toLowerCase() !== "reserved") fail("The Core admission is not in the reserved state.");
    if (clean(reservation.network).toLowerCase() !== "mainnet" || clean(reservation.asset_code).toUpperCase() !== "PI") {
      fail("The reservation is not a Mainnet PI admission.");
    }
    if (clean(reservation.project_id).toLowerCase() !== clean(expected.project_id).toLowerCase() ||
        clean(reservation.project_code).toUpperCase() !== clean(expected.project_code).toUpperCase()) {
      fail("The reserved admission belongs to a different project.");
    }
    if (clean(reservation.payer_pi_uid) !== clean(user.pi_uid)) fail("The reservation belongs to a different Pi identity.");
    if (Number(reservation.amount) !== Number(expected.amount) || Number(reservation.duration_days) !== Number(expected.duration)) {
      fail("The reservation amount or duration does not match this investment.");
    }
    if (clean(reservation.term_version_id).toLowerCase() !== clean(expected.term_version_id).toLowerCase() ||
        clean(reservation.acceptance_id).toLowerCase() !== clean(expected.acceptance_id).toLowerCase()) {
      fail("The reservation does not match the exact accepted staking offer.");
    }
    if (clean(reservation.term_hash).toLowerCase() !== clean(expected.term_hash).toLowerCase() ||
        clean(reservation.policy_revision) !== clean(expected.policy_revision) ||
        clean(reservation.policy_hash).toLowerCase() !== clean(expected.policy_hash).toLowerCase()) {
      fail("The reservation policy/term hashes do not match the accepted offer.");
    }
    if (reservation.request_id && clean(reservation.request_id).toLowerCase() !== clean(requestId).toLowerCase()) {
      fail("The reservation request ID does not match this request.");
    }
    const expiresAt = Date.parse(clean(reservation.expires_at));
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) fail("The Core admission reservation has expired. No Pi payment was started.");

    return {
      admission_id: clean(reservation.admission_id),
      state: "reserved",
      network: "mainnet",
      asset_code: "PI",
      project_id: clean(reservation.project_id),
      project_code: clean(reservation.project_code),
      payer_pi_uid: clean(reservation.payer_pi_uid),
      amount: String(reservation.amount),
      duration_days: Number(reservation.duration_days),
      term_version_id: clean(reservation.term_version_id),
      acceptance_id: clean(reservation.acceptance_id),
      term_hash: clean(reservation.term_hash),
      policy_revision: clean(reservation.policy_revision),
      policy_hash: clean(reservation.policy_hash),
      expires_at: new Date(expiresAt).toISOString(),
      request_id: clean(requestId),
    };
  }

  async function reserveCoreAdmission(input, project, acceptance) {
    if (String(project.network || "").toLowerCase() !== "mainnet") fail("Core admission is Mainnet only.");
    if (String(project.project_type || "").toLowerCase() !== "core") fail("This admission bridge is only for Core Projects.");
    if (String(project.status || "").toLowerCase() !== "active") fail("Only ACTIVE Core Projects can receive new investments.");
    if (!window.Pi || typeof window.Pi.createPayment !== "function") fail("Pi payment API is unavailable. Open ALBUKHR in Pi Browser.");
    if (!window.AlbukhrPiAuth || typeof window.AlbukhrPiAuth.ensurePiAuth !== "function") fail("Pi authentication is unavailable.");
    if (!acceptance || !clean(acceptance.acceptance_id)) fail("The exact recorded staking acceptance is unavailable.");

    const user = await window.AlbukhrPiAuth.ensurePiAuth();
    if (!user || !clean(user.pi_uid) || clean(user.network).toLowerCase() !== "mainnet") {
      fail("A verified Mainnet Pi identity is required. No Pi payment was started.");
    }

    // Do not start a second Core payment while this Pioneer has an earlier
    // incomplete Core Mainnet payment. The Auth Core retries server-side
    // approval/completion from its in-memory Pi PaymentDTO queue first.
    if (typeof window.AlbukhrPiAuth.retryPendingCoreIncompletePayments === "function") {
      await window.AlbukhrPiAuth.retryPendingCoreIncompletePayments();
    }

    const amount = amountNumber(input.amount);
    const duration = Number(input.duration);
    if (!Number.isInteger(duration) || duration <= 0) fail("The selected Core duration is invalid.");

    const key = [
      clean(acceptance.project_id).toLowerCase(), clean(acceptance.acceptance_id).toLowerCase(),
      String(amount), String(duration), clean(acceptance.term_version_id).toLowerCase(), clean(user.pi_uid),
    ].join("|");
    const requestId = getRequestId(key);
    const expected = {
      project_id: acceptance.project_id,
      project_code: acceptance.project_code,
      amount,
      duration,
      term_version_id: acceptance.term_version_id,
      acceptance_id: acceptance.acceptance_id,
      term_hash: acceptance.term_hash,
      policy_revision: acceptance.policy_revision,
      policy_hash: acceptance.policy_hash,
    };

    // Uses the one acceptance just recorded by the existing policy wrapper.
    const response = await api().post(ROUTES.reserve, {
      project_code: expected.project_code,
      amount,
      duration,
      term_version_id: expected.term_version_id,
      acceptance_id: expected.acceptance_id,
      request_id: requestId,
    });
    const admission = assertReservation(response, expected, user, requestId);
    admission.request_key = key;
    return admission;
  }

  async function reconcileVerifiedRelease(paymentId, admission) {
    const id = clean(paymentId);
    const admissionId = clean(admission?.admission_id);
    if (!id || !UUID.test(admissionId)) return false;

    const result = await api().post(ROUTES.release, {
      payment_id: id,
      admission_id: admissionId,
    });
    if (!result || clean(result.admission_id).toLowerCase() !== admissionId.toLowerCase() ||
        clean(result.payment_id) !== id || clean(result.state).toLowerCase() !== "released" ||
        clean(result.network).toLowerCase() !== "mainnet") {
      fail("The server did not confirm release of the cancelled Core payment admission.");
    }
    return true;
  }

  function installPiMetadataGuard() {
    const pi = window.Pi;
    if (!pi || typeof pi.createPayment !== "function") fail("Pi payment API is unavailable.");
    if (guardedPiCreatePayment && pi.createPayment === guardedPiCreatePayment) return;
    if (guardedPiCreatePayment && pi.createPayment !== guardedPiCreatePayment) {
      // The policy acceptance module temporarily wraps this guard for each
      // payment and restores it afterwards. Do not wrap the temporary layer.
      if (typeof originalPiCreatePayment === "function") return;
    }

    originalPiCreatePayment = pi.createPayment;
    guardedPiCreatePayment = function (paymentData, callbacks) {
      const active = currentAdmission;
      if (!active || active.state === "released") {
        return originalPiCreatePayment.apply(this, arguments);
      }
      if (Date.parse(active.expires_at) <= Date.now()) {
        const error = new Error("The Core admission expired before Pi payment creation. No payment was started.");
        if (typeof callbacks?.onError === "function") callbacks.onError(error);
        return undefined;
      }

      const metadata = {
        ...(paymentData?.metadata || {}),
        network: "mainnet",
        action: "core_investment",
        core_stake_admission_id: active.admission_id,
        core_stake_admission_version: "v1",
      };
      const preparedPayment = { ...paymentData, metadata };
      const guardedCallbacks = { ...(callbacks || {}) };
      const originalOnCancel = callbacks?.onCancel;
      const originalOnError = callbacks?.onError;

      // Pi supplies the payment ID for cancellations. Ask the trusted API to
      // verify Pi's server-side cancelled/failed status before releasing the
      // admission. A failed/unknown API check leaves it uncertain (fail closed).
      guardedCallbacks.onCancel = async function (paymentId) {
        try {
          await reconcileVerifiedRelease(paymentId, active);
        } catch (error) {
          console.warn("ALBUKHR Core admission cancellation reconciliation was not confirmed.", error);
        }
        if (typeof originalOnCancel === "function") {
          return originalOnCancel.apply(this, arguments);
        }
      };

      guardedCallbacks.onError = async function (error, payment) {
        const paymentId = clean(payment?.identifier);
        const paymentMetadata = payment?.metadata;
        const matchesAdmission = paymentId && paymentMetadata &&
          clean(paymentMetadata.core_stake_admission_id).toLowerCase() === active.admission_id.toLowerCase() &&
          clean(paymentMetadata.network).toLowerCase() === "mainnet" &&
          clean(paymentMetadata.action).toLowerCase() === "core_investment";
        if (matchesAdmission) {
          try {
            await reconcileVerifiedRelease(paymentId, active);
          } catch (reconciliationError) {
            console.warn("ALBUKHR Core admission error reconciliation was not confirmed.", reconciliationError);
          }
        }
        if (typeof originalOnError === "function") {
          return originalOnError.apply(this, arguments);
        }
      };

      // Mark uncertain BEFORE invoking Pi SDK. If the browser disappears after
      // SDK dispatch, neither a timeout nor an onCancel callback proves that
      // no Pi payment was created. The client never auto-releases admission.
      const markUncertain = async () => {
        if (active.state === "uncertain") return;
        const result = await api().post(ROUTES.uncertain, {
          admission_id: active.admission_id,
          project_code: active.project_code,
          amount: Number(active.amount),
          duration: active.duration_days,
          term_version_id: active.term_version_id,
          acceptance_id: active.acceptance_id,
        });
        if (!result || clean(result.admission_id).toLowerCase() !== active.admission_id.toLowerCase() ||
            clean(result.state).toLowerCase() !== "uncertain" || clean(result.network).toLowerCase() !== "mainnet") {
          fail("The server could not confirm the uncertain admission state. Pi payment was not started.");
        }
        active.state = "uncertain";
        pendingRequestIds.delete(active.request_key);
      };

      Promise.resolve()
        .then(markUncertain)
        .then(() => originalPiCreatePayment.call(pi, preparedPayment, guardedCallbacks))
        .catch((error) => {
          if (typeof callbacks?.onError === "function") callbacks.onError(error);
          else console.error("ALBUKHR Core admission Pi dispatch failed:", error);
        });
      return undefined;
    };
    pi.createPayment = guardedPiCreatePayment;
  }

  async function beforeStakeOperation(context) {
    const input = context?.input || {};
    const acceptance = context?.acceptance;
    const project = await resolveProject(input);
    const projectType = clean(project?.project_type).toLowerCase();

    // This bridge is deliberately Core-only. Internal and External Projects
    // continue through their existing flows without admission API requests.
    if (projectType !== "core") return;
    if (bridgeBusy) fail("Another Core investment is already being processed.");
    bridgeBusy = true;

    try {
      const status = await api().get(ROUTES.status);
      if (!status || status.success === false || clean(status.network).toLowerCase() !== "mainnet") {
        fail("Core admission status could not be verified. No Pi payment was started.");
      }
      // Feature flag OFF preserves the prior, policy-accepted Core flow.
      if (status.enabled !== true) return;

      const admission = await reserveCoreAdmission(input, project, acceptance);
      currentAdmission = admission;
      installPiMetadataGuard();
    } catch (error) {
      currentAdmission = null;
      bridgeBusy = false;
      throw error;
    }
  }

  function afterStakeOperation() {
    currentAdmission = null;
    bridgeBusy = false;
  }

  function install() {
    const acceptanceBridge = window.AlbukhrStakingPolicyAcceptance;
    if (!acceptanceBridge || typeof acceptanceBridge.registerBeforeStakeOperation !== "function" ||
        typeof acceptanceBridge.registerAfterStakeOperation !== "function") {
      fail("The staking policy acceptance hook API is unavailable. Core admission was not installed.");
    }
    if (unregisterBeforeHook || unregisterAfterHook) return;
    unregisterBeforeHook = acceptanceBridge.registerBeforeStakeOperation(beforeStakeOperation);
    unregisterAfterHook = acceptanceBridge.registerAfterStakeOperation(afterStakeOperation);
  }

  window.AlbukhrCoreStakeAdmissionBridge = Object.freeze({
    install,
    reserveCoreAdmission,
    beforeStakeOperation,
    afterStakeOperation,
  });

  // This script is loaded immediately after the policy-acceptance script.
  // Hook registration does not depend on DOM readiness.
  install();
})(window);
