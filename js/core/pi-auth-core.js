/* =========================================================
   ALBUKHR PI AUTH CORE — MAINNET IDENTITY + INCOMPLETE CORE PAYMENT RECOVERY v1.3
   File: js/core/pi-auth-core.js

   Purpose:
   - Initialize Pi SDK and authenticate the Pioneer.
   - Keep the Pi access token in memory only.
   - Verify/register identity through the trusted Mainnet API.
   - Never write Pi identity or login records directly from the browser.
   - Keep Mainnet and Testnet environments strictly separated.
   - Preserve the existing window.AlbukhrPiAuth public API.
   - Prevent duplicate Pi SDK initialization and duplicate authentication.
   - Bound SDK, authentication, and trusted API waits with safe timeouts.
   - Require Pi Browser before starting Pi-authenticated operations.
   - Recover incomplete Mainnet Core payments through the trusted API only.

   Dependencies:
   - Pi SDK
   - js/core/environment-core.js
   - js/core/supabase-core.js (network cross-check only)
   - js/core/pi-browser-access-guard.js (loaded on demand)
========================================================= */

(function (window) {
  "use strict";

  if (window.AlbukhrPiAuth) {
    console.warn("ALBUKHR Pi Auth Core already initialized.");
    return;
  }

  const MAINNET = "mainnet";
  const MAINNET_IDENTITY_API = "https://albukhr-api.onrender.com/api/identity";
  const MAINNET_CORE_API_BASE = "https://albukhr-api.onrender.com";
  const CORE_INCOMPLETE_PAYMENT_ROUTES = Object.freeze({
    approve: "/api/pi-payment-approve",
    complete: "/api/pi-payment-complete",
    release: "/api/core-stake-admission/reconcile-release"
  });
  const PI_BROWSER_GUARD_PATH = "/js/core/pi-browser-access-guard.js?v=20261204-pi-browser-gate-v1";
  const PI_BROWSER_REQUIRED = "PI_BROWSER_REQUIRED";

  // These limits affect how long a caller waits. They do not cancel Pi SDK calls.
  const PI_INIT_TIMEOUT_MS = 15000;
  const PI_AUTH_TIMEOUT_MS = 60000;
  const IDENTITY_API_TIMEOUT_MS = 20000;
  const CORE_PAYMENT_RECOVERY_TIMEOUT_MS = 20000;

  let initialized = false;
  let piInitializationPromise = null;
  let authenticatedUser = null;
  let accessToken = null;
  let authenticationPromise = null;
  let authenticationGeneration = 0;
  let piBrowserGuardPromise = null;

  // PaymentDTOs are held in memory only until trusted server-side recovery succeeds.
  // No payment state, identity, or token is written to browser storage.
  const pendingCoreIncompletePayments = new Map();
  const activeCoreRecoveryPromises = new Map();

  function dispatchAuthStage(stage, message) {
    try {
      window.dispatchEvent(new CustomEvent("albukhr:pi-auth-stage", {
        detail: {
          stage: String(stage || "unknown"),
          message: String(message || "")
        }
      }));
    } catch (_) {}
  }

  function makePiBrowserRequiredError() {
    const error = new Error(PI_BROWSER_REQUIRED);
    error.code = PI_BROWSER_REQUIRED;
    return error;
  }

  function isPiBrowserRequiredError(error) {
    return Boolean(error && (error.code === PI_BROWSER_REQUIRED || error.message === PI_BROWSER_REQUIRED));
  }

  function loadPiBrowserGuard() {
    if (window.AlbukhrPiBrowserGuard) return Promise.resolve(window.AlbukhrPiBrowserGuard);
    if (piBrowserGuardPromise) return piBrowserGuardPromise;

    piBrowserGuardPromise = new Promise(function (resolve) {
      const existing = Array.from(document.scripts || []).find(function (script) {
        return String(script.src || "").includes("/js/core/pi-browser-access-guard.js");
      });

      if (existing) {
        if (window.AlbukhrPiBrowserGuard) return resolve(window.AlbukhrPiBrowserGuard);
        existing.addEventListener("load", function () { resolve(window.AlbukhrPiBrowserGuard || null); }, { once: true });
        existing.addEventListener("error", function () { resolve(null); }, { once: true });
        return;
      }

      const script = document.createElement("script");
      script.src = PI_BROWSER_GUARD_PATH;
      script.async = true;
      script.onload = function () { resolve(window.AlbukhrPiBrowserGuard || null); };
      script.onerror = function () {
        console.warn("ALBUKHR Pi Browser access guard could not be downloaded; using the built-in browser check.");
        resolve(null);
      };
      (document.head || document.documentElement).appendChild(script);
    }).then(function (guard) {
      return guard;
    });

    return piBrowserGuardPromise;
  }

  function requirePiBrowser(guard) {
    if (guard && typeof guard.requirePiBrowser === "function") {
      return guard.requirePiBrowser();
    }

    // Fallback if the shared UI module cannot be loaded. Pi SDK presence is
    // deliberately not used as a browser detector because the SDK bundle is
    // downloadable in ordinary browsers as well.
    const ua = String(window.navigator && window.navigator.userAgent || "");
    if (/pi\s?-?browser|pibrowser/i.test(ua)) return true;

    try {
      window.dispatchEvent(new CustomEvent("albukhr:pi-browser-required"));
    } catch (_) {}
    try {
      if (typeof window.alert === "function") {
        window.alert(
          "Pi Browser Required\n\n" +
          "This ALBUKHR feature needs Pi authentication. Open this same link in Pi Browser to continue.\n\n" +
          "Wannan aikin yana bukatar Pi Browser domin tabbatar da Pi identity."
        );
      }
    } catch (_) {}
    throw makePiBrowserRequiredError();
  }

  function withTimeout(promise, milliseconds, errorCode) {
    return new Promise(function (resolve, reject) {
      let settled = false;
      const timer = window.setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error(errorCode));
      }, milliseconds);

      Promise.resolve(promise).then(function (value) {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(value);
      }, function (error) {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        reject(error);
      });
    });
  }

  async function fetchWithTimeout(url, options, milliseconds, errorCode) {
    const requestOptions = Object.assign({}, options || {});
    const AbortControllerCtor = window.AbortController;

    if (typeof AbortControllerCtor === "function") {
      const controller = new AbortControllerCtor();
      requestOptions.signal = controller.signal;
      const timer = window.setTimeout(function () {
        try { controller.abort(); } catch (_) {}
      }, milliseconds);

      try {
        return await fetch(url, requestOptions);
      } catch (error) {
        if (controller.signal && controller.signal.aborted) {
          throw new Error(errorCode);
        }
        throw error;
      } finally {
        window.clearTimeout(timer);
      }
    }

    // Older embedded browsers may not expose AbortController. In that case,
    // bound the caller's wait while preserving the existing request semantics.
    return await withTimeout(fetch(url, requestOptions), milliseconds, errorCode);
  }

  function getEnvironmentCore() {
    const environment = window.ALBukhrEnvironment;
    if (!environment || typeof environment.isKnown !== "function" || !environment.isKnown()) {
      throw new Error("ALBUKHR Environment Core is unavailable or invalid.");
    }
    return environment;
  }

  function getSupabaseCore() {
    const core = window.ALBUKHR_SUPABASE;
    if (!core || typeof core.isNetwork !== "function") {
      throw new Error("ALBUKHR Supabase Core is unavailable or invalid.");
    }
    return core;
  }

  function getEnvironment() {
    return getEnvironmentCore();
  }

  function getNetwork() {
    return String(getEnvironment().getNetwork() || "").trim().toLowerCase();
  }

  function validateNetwork(value) {
    const network = String(value || "").trim().toLowerCase();
    if (network !== "mainnet" && network !== "testnet") {
      throw new Error("Invalid ALBUKHR network.");
    }
    return network;
  }

  function requireMainnet() {
    const network = validateNetwork(getNetwork());
    if (network !== MAINNET) {
      throw new Error("The Mainnet identity API cannot be used from Testnet.");
    }
    if (!getSupabaseCore().isNetwork(MAINNET)) {
      throw new Error("Supabase network does not match the Mainnet environment.");
    }
  }

  function requirePiSDK() {
    if (window.__ALBUKHR_PI_SDK_LOAD_ERROR === true) {
      throw new Error("PI_SDK_SCRIPT_LOAD_FAILED");
    }

    const Pi = window.Pi;
    if (!Pi || typeof Pi.init !== "function" || typeof Pi.authenticate !== "function") {
      throw new Error("PI_SDK_UNAVAILABLE");
    }
    return Pi;
  }

  async function initPi() {
    // Require a supported Pi Browser context before initializing or invoking Pi SDK.
    const browserGuard = await loadPiBrowserGuard();
    requirePiBrowser(browserGuard);

    // Mainnet code must never initialize the Testnet Pi Sandbox SDK.
    requireMainnet();

    if (initialized) return true;

    const environment = getEnvironment();
    const Pi = requirePiSDK();
    const network = validateNetwork(environment.getNetwork());

    if (!piInitializationPromise) {
      console.info("Initializing ALBUKHR Pi SDK.", {
        environment: environment.getName(),
        network,
        sandbox: false
      });
      dispatchAuthStage("sdk-initializing", "Initializing the Mainnet Pi SDK…");

      /*
       * Keep this underlying promise until Pi.init() genuinely resolves or
       * rejects. A caller timeout cannot cancel Pi.init(), so a timeout must
       * never clear this shared promise and allow a concurrent second call.
       */
      piInitializationPromise = Promise.resolve()
        .then(function () {
          return Pi.init({
            version: "2.0",
            sandbox: false
          });
        })
        .then(function () {
          initialized = true;
          console.info("ALBUKHR Pi SDK initialized.", { network });
          dispatchAuthStage("sdk-initialized", "Pi SDK initialized. Preparing Pi sign-in…");
          return true;
        })
        .catch(function (error) {
          initialized = false;
          piInitializationPromise = null;
          dispatchAuthStage("sdk-init-failed", "Pi SDK initialization failed.");
          throw error;
        });
    }

    return withTimeout(
      piInitializationPromise,
      PI_INIT_TIMEOUT_MS,
      "PI_SDK_INIT_TIMEOUT"
    );
  }

  function normalizeText(value) {
    if (value === null || value === undefined) return null;
    const result = String(value).trim();
    return result || null;
  }

  function isMainnetCoreAdmissionPayment(payment) {
    const metadata = payment?.metadata;
    return Boolean(
      payment && typeof payment === "object" && !Array.isArray(payment) &&
      metadata && typeof metadata === "object" && !Array.isArray(metadata) &&
      normalizeText(metadata.network)?.toLowerCase() === MAINNET &&
      normalizeText(metadata.action)?.toLowerCase() === "core_investment"
    );
  }

  async function postMainnetCoreRecovery(path, body) {
    requireMainnet();
    const token = normalizeText(accessToken);
    if (!authenticatedUser || !token) throw new Error("Verified Mainnet Pi authentication is required for incomplete Core payment recovery.");

    const response = await fetchWithTimeout(`${MAINNET_CORE_API_BASE}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      body: JSON.stringify(body || {})
    }, CORE_PAYMENT_RECOVERY_TIMEOUT_MS, "ALBUKHR_CORE_PAYMENT_RECOVERY_TIMEOUT");

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || payload.success !== true || !payload.data) {
      throw new Error(normalizeText(payload?.error) || `Mainnet Core payment recovery failed (${response.status}).`);
    }
    return payload.data;
  }

  function validateCoreIncompletePayment(payment) {
    if (!isMainnetCoreAdmissionPayment(payment)) {
      throw new Error("This is not a Mainnet Core investment payment.");
    }
    const metadata = payment.metadata;
    const paymentId = normalizeText(payment.identifier);
    const admissionId = normalizeText(metadata.core_stake_admission_id);
    const projectCode = normalizeText(metadata.project_code);
    const termVersionId = normalizeText(metadata.term_version_id);
    const acceptanceId = normalizeText(metadata.acceptance_id);
    const duration = Number(metadata.duration ?? metadata.duration_days);
    const amount = Number(payment.amount);
    const txid = normalizeText(payment.transaction?.txid);

    if (!paymentId || paymentId.length > 200) throw new Error("Incomplete Core payment has no valid Pi payment ID.");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(admissionId || "")) {
      throw new Error("Incomplete Core payment has no valid admission ID. It cannot be settled automatically.");
    }
    if (!projectCode || projectCode.length > 100) throw new Error("Incomplete Core payment has no valid project code.");
    if (!termVersionId || !acceptanceId) throw new Error("Incomplete Core payment is missing its accepted term/consent references.");
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) throw new Error("Incomplete Core payment amount is invalid.");
    if (!Number.isInteger(duration) || duration <= 0) throw new Error("Incomplete Core payment duration is invalid.");
    if (String(payment.network || "").toLowerCase() !== "pi network" || String(payment.direction || "").toLowerCase() !== "user_to_app") {
      throw new Error("Incomplete Core payment is not a Mainnet user-to-app Pi payment.");
    }
    if (payment.status?.cancelled === true || payment.status?.user_cancelled === true || payment.status?.failed === true) {
      return { paymentId, admissionId, cancelled: true };
    }
    if (!txid) throw new Error("The incomplete Mainnet Core payment has no blockchain transaction ID yet. Recovery remains pending.");

    // Normally Pi invokes this callback while developer_completed is false.
    // If a previous API attempt completed Pi but did not return a confirmed
    // ALBUKHR stake result, retry the same trusted completion route so the
    // backend can verify the completed PaymentDTO and finish settlement.
    return { paymentId, admissionId, projectCode, termVersionId, acceptanceId, amount, duration, txid, cancelled: false };
  }

  async function recoverOneCoreIncompletePayment(payment) {
    const details = validateCoreIncompletePayment(payment);
    if (normalizeText(payment.user_uid) !== normalizeText(authenticatedUser?.pi_uid)) {
      throw new Error("Incomplete Core payment belongs to a different authenticated Pi identity.");
    }

    if (details.cancelled) {
      const released = await postMainnetCoreRecovery(CORE_INCOMPLETE_PAYMENT_ROUTES.release, {
        payment_id: details.paymentId,
        admission_id: details.admissionId
      });
      if (normalizeText(released.admission_id)?.toLowerCase() !== details.admissionId.toLowerCase() ||
          normalizeText(released.payment_id) !== details.paymentId ||
          normalizeText(released.state)?.toLowerCase() !== "released" ||
          normalizeText(released.network)?.toLowerCase() !== MAINNET) {
        throw new Error("Trusted API did not confirm release of the cancelled Core payment admission.");
      }
      return { payment_id: details.paymentId, state: "released" };
    }

    // Only minimal identifiers are sent. The API re-fetches the PaymentDTO
    // from Pi and validates identity, project, consent, admission, and amount.
    await postMainnetCoreRecovery(CORE_INCOMPLETE_PAYMENT_ROUTES.approve, {
      payment_id: details.paymentId,
      project_code: details.projectCode,
      amount: details.amount,
      duration: details.duration,
      term_version_id: details.termVersionId,
      acceptance_id: details.acceptanceId
    });

    const completion = await postMainnetCoreRecovery(CORE_INCOMPLETE_PAYMENT_ROUTES.complete, {
      payment_id: details.paymentId,
      txid: details.txid,
      project_code: details.projectCode,
      amount: details.amount,
      duration: details.duration,
      term_version_id: details.termVersionId,
      acceptance_id: details.acceptanceId
    });

    if (!completion.completion || completion.completion.status?.developer_completed !== true || !completion.stake) {
      throw new Error("Pi completion or ALBUKHR Core stake settlement was not confirmed. Recovery remains pending.");
    }

    return { payment_id: details.paymentId, state: "settled", stake: completion.stake };
  }

  async function retryPendingCoreIncompletePayments() {
    if (!authenticatedUser || !accessToken) return 0;
    requireMainnet();
    let recovered = 0;

    for (const [paymentId, payment] of Array.from(pendingCoreIncompletePayments.entries())) {
      // Keep a different pioneer's in-memory item untouched until that Pioneer
      // authenticates. Never send one user's payment under another user's token.
      if (normalizeText(payment.user_uid) !== normalizeText(authenticatedUser.pi_uid)) continue;

      let active = activeCoreRecoveryPromises.get(paymentId);
      if (!active) {
        active = recoverOneCoreIncompletePayment(payment);
        activeCoreRecoveryPromises.set(paymentId, active);
      }
      try {
        await active;
        pendingCoreIncompletePayments.delete(paymentId);
        recovered += 1;
      } finally {
        if (activeCoreRecoveryPromises.get(paymentId) === active) {
          activeCoreRecoveryPromises.delete(paymentId);
        }
      }
    }
    return recovered;
  }

  function onIncompletePaymentFound(payment) {
    if (!isMainnetCoreAdmissionPayment(payment)) {
      // Preserve existing behavior for non-Core, External, Internal, and Testnet payments.
      console.warn("ALBUKHR incomplete non-Core Pi payment found; existing workflow remains responsible.", payment);
      return;
    }

    const paymentId = normalizeText(payment.identifier);
    if (!paymentId) {
      console.warn("ALBUKHR incomplete Core payment was not queued because it has no Pi payment ID.");
      return;
    }

    // Keep the DTO only in memory. The server will independently fetch and verify it.
    pendingCoreIncompletePayments.set(paymentId, payment);
    if (authenticatedUser && accessToken && getNetwork() === MAINNET) {
      retryPendingCoreIncompletePayments().catch(function (error) {
        console.warn("ALBUKHR Core incomplete payment recovery remains pending.", {
          payment_id: paymentId,
          message: error?.message || String(error)
        });
      });
    }
  }

  function normalizePiUser(authResult) {
    const rawUser = authResult?.user || authResult || null;
    if (!rawUser) throw new Error("Pi authentication returned no user.");

    const piUid = normalizeText(rawUser.uid);
    const username = normalizeText(rawUser.username);
    const walletAddress = normalizeText(rawUser.wallet_address);

    if (!piUid) throw new Error("Pi UID is missing.");
    if (!username) throw new Error("Pi username is missing.");

    // These client-side values are used for UI consistency only. The API
    // independently verifies the token and derives its own authoritative UID.
    return Object.freeze({
      pi_uid: piUid,
      username,
      wallet_address: walletAddress
    });
  }

  async function identityRequest(action) {
    requireMainnet();

    const token = normalizeText(accessToken);
    if (!token) throw new Error("Pi authentication token is unavailable.");

    dispatchAuthStage("identity-verifying", "Pi approved the sign-in. ALBUKHR is verifying your identity…");

    const response = await fetchWithTimeout(`${MAINNET_IDENTITY_API}/${action}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json"
      },
      credentials: "omit",
      cache: "no-store",
      redirect: "error"
    }, IDENTITY_API_TIMEOUT_MS, "ALBUKHR_IDENTITY_API_TIMEOUT");

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || payload.success !== true) {
      const message = normalizeText(payload?.error) ||
        `ALBUKHR identity verification failed (${response.status}).`;
      throw new Error(message);
    }

    if (String(payload.network || "").toLowerCase() !== MAINNET) {
      throw new Error("ALBUKHR identity response returned the wrong network.");
    }

    return payload;
  }

  async function recordFailedLogin(piUser, originalError) {
    if (!piUser?.pi_uid || !accessToken || getNetwork() !== MAINNET) {
      console.warn("A failed login event could not be safely recorded by the trusted API.");
      return null;
    }

    try {
      // No client-supplied UID/network is sent. The API revalidates the token
      // with Pi /v2/me and records only the identity returned by Pi.
      return await identityRequest("login-failure");
    } catch (recordError) {
      console.warn("Failed login event could not be recorded through the trusted API.", {
        originalError: originalError?.message || String(originalError || ""),
        recordError: recordError?.message || String(recordError?.message || "")
      });
      return null;
    }
  }

  async function recordSuccessfulLogin(piUser) {
    if (!piUser?.pi_uid) throw new Error("Pi user identity is required.");

    const result = await identityRequest("login");
    const verifiedUid = normalizeText(result.pi_uid);
    const userId = normalizeText(result.user_id);
    const verifiedUsername = normalizeText(result.username);

    if (!userId) throw new Error("Trusted Mainnet identity API returned no ALBUKHR user ID.");
    if (!verifiedUid || verifiedUid !== piUser.pi_uid) {
      throw new Error("Pi identity returned by the server does not match the SDK session.");
    }

    return Object.freeze({
      userId,
      piUid: verifiedUid,
      username: verifiedUsername || piUser.username
    });
  }

  function buildAuthenticatedUser(userId, piUser) {
    const environment = getEnvironment();
    const network = validateNetwork(environment.getNetwork());

    if (!userId) throw new Error("ALBUKHR user ID is required.");
    if (!piUser) throw new Error("Pi user is required.");

    return Object.freeze({
      id: userId,
      pi_uid: piUser.pi_uid,
      username: piUser.username,
      wallet_address: piUser.wallet_address,
      environment: environment.getKey(),
      network
    });
  }

  async function runAuthentication(generation) {
    let piUser = null;

    try {
      dispatchAuthStage("starting", "Starting secure Mainnet Pi authentication…");
      await initPi();
      if (generation !== authenticationGeneration) {
        throw new Error("PI_AUTHENTICATION_CANCELLED");
      }

      const Pi = requirePiSDK();
      const environment = getEnvironment();
      const network = validateNetwork(environment.getNetwork());

      console.info("Authenticating ALBUKHR Pi user.", {
        environment: environment.getName(),
        network
      });
      dispatchAuthStage("pi-authenticating", "Pi SDK is ready. Waiting for Pi account approval…");

      // Pi.authenticate() has no supported cancellation method. The public
      // caller gets a bounded wait, while this shared operation remains the
      // single in-flight authentication until the SDK promise settles.
      const authResult = await Pi.authenticate(
        ["username", "payments", "wallet_address"],
        onIncompletePaymentFound
      );

      if (generation !== authenticationGeneration) {
        throw new Error("PI_AUTHENTICATION_CANCELLED");
      }
      if (!authResult) throw new Error("Pi authentication returned no result.");

      piUser = normalizePiUser(authResult);
      accessToken = normalizeText(authResult.accessToken);
      if (!accessToken) throw new Error("Pi authentication returned no access token.");

      const verified = await recordSuccessfulLogin(piUser);
      if (generation !== authenticationGeneration) {
        throw new Error("PI_AUTHENTICATION_CANCELLED");
      }

      const trustedPiUser = Object.freeze({
        pi_uid: verified.piUid,
        username: verified.username,
        // Wallet address is retained only as an SDK-provided UI value. It is
        // never sent as proof of identity to the server.
        wallet_address: piUser.wallet_address
      });

      authenticatedUser = buildAuthenticatedUser(verified.userId, trustedPiUser);

      console.info("ALBUKHR authentication successful.", {
        user_id: authenticatedUser.id,
        pi_uid: authenticatedUser.pi_uid,
        username: authenticatedUser.username,
        network: authenticatedUser.network
      });

      dispatchAuthStage("complete", "Mainnet Pi authentication completed.");
      window.dispatchEvent(new CustomEvent("albukhr:auth-success", {
        detail: { user: authenticatedUser }
      }));

      // The Pi SDK can report an incomplete payment during authentication,
      // before the access token and trusted ALBUKHR identity are available.
      // Retry after identity verification, without blocking normal sign-in UI.
      retryPendingCoreIncompletePayments().catch(function (error) {
        console.warn("ALBUKHR Core incomplete payment recovery remains pending after sign-in.", {
          message: error?.message || String(error)
        });
      });

      return authenticatedUser;
    } catch (error) {
      if (generation === authenticationGeneration) {
        if (piUser && !isPiBrowserRequiredError(error)) await recordFailedLogin(piUser, error);
        authenticatedUser = null;
        accessToken = null;
        dispatchAuthStage("failed", "Mainnet Pi authentication did not complete.");
      }

      console.error("ALBUKHR Pi authentication failed.", error);
      window.dispatchEvent(new CustomEvent("albukhr:auth-failed", {
        detail: { error }
      }));
      throw error;
    }
  }

  function authenticate() {
    if (authenticatedUser) return Promise.resolve(authenticatedUser);

    if (!authenticationPromise) {
      const generation = authenticationGeneration;
      const attempt = runAuthentication(generation);
      authenticationPromise = attempt;

      // Do not clear this reference when only a caller timeout fires. The
      // underlying Pi.authenticate() may still be pending and cannot be
      // cancelled; retaining it prevents a second concurrent SDK request.
      attempt.then(function () {
        if (authenticationPromise === attempt) authenticationPromise = null;
      }, function () {
        if (authenticationPromise === attempt) authenticationPromise = null;
      });
    }

    return withTimeout(
      authenticationPromise,
      PI_AUTH_TIMEOUT_MS,
      "PI_AUTHENTICATION_TIMEOUT"
    );
  }

  async function ensurePiAuth() {
    if (authenticatedUser) return authenticatedUser;
    return authenticate();
  }

  function getCurrentUser() {
    return authenticatedUser;
  }

  function getCurrentUserId() {
    return authenticatedUser?.id || null;
  }

  function getPiUid() {
    return authenticatedUser?.pi_uid || null;
  }

  function getUsername() {
    return authenticatedUser?.username || null;
  }

  function getWalletAddress() {
    return authenticatedUser?.wallet_address || null;
  }

  function getAccessToken() {
    // Pi access token remains memory-only and is never persisted to storage.
    return accessToken;
  }

  function isAuthenticated() {
    return authenticatedUser !== null;
  }

  async function requireAuth(redirectUrl = "login.html") {
    if (authenticatedUser) return authenticatedUser;

    try {
      return await ensurePiAuth();
    } catch (error) {
      console.error("ALBUKHR authentication required.", error);

      // A browser-context mismatch is not a missing ALBUKHR account. Keep the
      // user on the current page so the shared Pi Browser notice stays visible.
      if (isPiBrowserRequiredError(error)) return null;

      if (redirectUrl) {
        const currentPath = window.location.pathname;
        const targetPath = new URL(redirectUrl, window.location.href).pathname;
        if (currentPath !== targetPath) window.location.replace(redirectUrl);
      }
      return null;
    }
  }

  function logout() {
    authenticationGeneration += 1;
    authenticatedUser = null;
    accessToken = null;
    // Keep an in-flight SDK authentication promise attached until it settles.
    // The generation change above prevents a late result from restoring login.

    document.documentElement.removeAttribute("data-albukhr-auth");
    window.dispatchEvent(new CustomEvent("albukhr:logout"));
    console.info("ALBUKHR authentication state cleared.");
  }

  function isInitialized() {
    return initialized;
  }

  function getEnvironmentInfo() {
    const environment = getEnvironment();
    return Object.freeze({
      key: environment.getKey(),
      name: environment.getName(),
      network: environment.getNetwork(),
      appUrl: environment.getAppUrl(),
      supabaseUrl: environment.getSupabaseUrl()
    });
  }

  function getAuthSnapshot() {
    if (!authenticatedUser) return null;
    return Object.freeze({
      id: authenticatedUser.id,
      pi_uid: authenticatedUser.pi_uid,
      username: authenticatedUser.username,
      wallet_address: authenticatedUser.wallet_address,
      environment: authenticatedUser.environment,
      network: authenticatedUser.network
    });
  }

  const AlbukhrPiAuth = Object.freeze({
    initPi,
    authenticate,
    ensurePiAuth,
    requireAuth,
    logout,
    isAuthenticated,
    isInitialized,
    getCurrentUser,
    getCurrentUserId,
    getPiUid,
    getUsername,
    getWalletAddress,
    getAccessToken,
    getNetwork,
    getEnvironmentInfo,
    getAuthSnapshot,
    retryPendingCoreIncompletePayments
  });

  window.AlbukhrPiAuth = AlbukhrPiAuth;

  // Load the shared browser-access layer early on every page that includes
  // the Pi Auth Core. This lets it intercept protected links before the user
  // navigates, while public pages remain readable and do not start Pi auth.
  loadPiBrowserGuard().catch(function () {
    // The authentication entry point retains a built-in User-Agent fallback.
  });

  console.info("ALBUKHR Pi Auth Core loaded.");
})(window);
