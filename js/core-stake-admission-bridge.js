/* ALBUKHR Core Stake Admission Bridge v1.
 * Loaded after js/staking-policy-acceptance.js on project.html.
 * The bridge is feature-gated by the trusted Mainnet API. With the feature
 * disabled, the existing Core and Internal payment flow remains unchanged.
 * No financial/admission state is written to browser storage.
 */
(function (window) {
  "use strict";

  if (window.AlbukhrCoreStakeAdmissionBridge) return;

  const ROUTES = Object.freeze({
    status: "/api/core-stake-admission/status",
    reserve: "/api/core-stake-admission/reserve",
    uncertain: "/api/core-stake-admission/mark-uncertain",
  });
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const pendingRequestIds = new Map();
  let currentAdmission = null;
  let originalAddStake = null;
  let bridgeBusy = false;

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

    const user = await window.AlbukhrPiAuth.ensurePiAuth();
    if (!user || !clean(user.pi_uid) || clean(user.network).toLowerCase() !== "mainnet") {
      fail("A verified Mainnet Pi identity is required. No Pi payment was started.");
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

    // The acceptance bridge already recorded explicit consent. The trusted API
    // independently verifies the same acceptance/session before reserving.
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

  function installPiMetadataGuard(admission) {
    const pi = window.Pi;
    if (!pi || typeof pi.createPayment !== "function") fail("Pi payment API is unavailable.");
    const original = pi.createPayment;

    pi.createPayment = function (paymentData, callbacks) {
      const active = currentAdmission;
      if (!active || active.admission_id !== admission.admission_id) {
        return original.apply(this, arguments);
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

      // Mark uncertain BEFORE invoking Pi SDK. If the browser disappears after
      // the SDK starts, neither a timeout nor an onCancel callback can prove
      // that a Pi payment was not created. Never auto-release from this client.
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
        .then(() => original.call(pi, preparedPayment, callbacks))
        .catch((error) => {
          if (typeof callbacks?.onError === "function") callbacks.onError(error);
          else console.error("ALBUKHR Core admission Pi dispatch failed:", error);
        });
      return undefined;
    };

    return () => {
      if (pi.createPayment !== original) pi.createPayment = original;
    };
  }

  async function runAddStake(input) {
    if (bridgeBusy) return { error: "Another investment is already being processed." };
    const original = originalAddStake;
    if (typeof original !== "function") return { error: "The existing staking method is unavailable." };

    let project;
    try {
      project = await resolveProject(input || {});
      const projectType = clean(project?.project_type).toLowerCase();
      if (projectType !== "core") {
        if (projectType === "internal" || projectType === "external") return original.apply(this, arguments);
        fail("The project type could not be verified. No Pi payment was started.");
      }

      const status = await api().get(ROUTES.status);
      if (!status || status.success === false || clean(status.network).toLowerCase() !== "mainnet") {
        fail("Core admission status could not be verified. No Pi payment was started.");
      }
      if (status.enabled !== true) return original.apply(this, arguments);

      bridgeBusy = true;
      const acceptanceBridge = window.AlbukhrStakingPolicyAcceptance;
      if (!acceptanceBridge || typeof acceptanceBridge.recordAcceptance !== "function") {
        fail("The exact staking policy acceptance bridge is unavailable.");
      }
      const acceptance = await acceptanceBridge.recordAcceptance(input || {});
      const admission = await reserveCoreAdmission(input || {}, project, acceptance);
      currentAdmission = admission;
      const restorePi = installPiMetadataGuard(admission);
      try {
        return await original.apply(this, arguments);
      } finally {
        restorePi();
        currentAdmission = null;
      }
    } catch (error) {
      currentAdmission = null;
      return { error: error?.message || "Core investment admission failed. No Pi payment was started." };
    } finally {
      bridgeBusy = false;
    }
  }

  function install() {
    if (window.addStake && !window.addStake.__coreAdmissionWrapped) {
      originalAddStake = window.addStake;
      const wrapped = function (input) {
        return runAddStake.call(this, input);
      };
      Object.defineProperty(wrapped, "__coreAdmissionWrapped", { value: true });
      window.addStake = wrapped;
    }
  }

  window.AlbukhrCoreStakeAdmissionBridge = Object.freeze({
    install,
    reserveCoreAdmission,
  });

  if (documentReady()) install();
  else window.addEventListener?.("load", install, { once: true });

  function documentReady() {
    return !window.document || window.document.readyState !== "loading";
  }
})(window);
