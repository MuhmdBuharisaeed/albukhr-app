/* =========================================================
   ALBUKHR PAGE AUTH GUARD
   File:
   js/core/page-auth-guard.js

   Purpose:
   - Protect authenticated ALBUKHR pages
   - Require ALBUKHR Pi authentication
   - Require a valid ALBUKHR users.id
   - Verify Mainnet/Testnet consistency
   - Expose authenticated page identity
   - Prevent protected page engines from starting early
   - No LocalStorage dependency
   - No sessionStorage dependency
   - No direct Supabase client creation
   - No UI authentication logic
   - Preserve the Pi Browser-required notice without redirect loops

   Depends on:
   1. js/core/environment-core.js
   2. js/core/pi-auth-core.js

   Public API:
   window.AlbukhrPageAuthGuard

   Events:
   albukhr:authenticated
   albukhr:auth-guard-failed
========================================================= */
(function (window) {
  "use strict";

  if (window.AlbukhrPageAuthGuard) {
    console.warn("⚠️ ALBUKHR Page Auth Guard already initialized.");
    return;
  }

  let protectionPromise = null;
  let protectedUser = null;
  let protectionCompleted = false;

  function isPiBrowserRequiredError(error) {
    return Boolean(error && (error.code === "PI_BROWSER_REQUIRED" || error.message === "PI_BROWSER_REQUIRED"));
  }

  function getEnvironmentCore() {
    const environment = window.ALBukhrEnvironment;
    if (!environment) throw new Error("ALBUKHR Environment Core is not loaded.");
    if (typeof environment.isKnown !== "function") throw new Error("ALBUKHR Environment Core is invalid.");
    if (!environment.isKnown()) throw new Error("ALBUKHR environment is not recognized.");
    return environment;
  }

  function getPiAuthCore() {
    const auth = window.AlbukhrPiAuth;
    if (!auth) throw new Error("ALBUKHR Pi Auth Core is not loaded.");
    if (typeof auth.ensurePiAuth !== "function") throw new Error("ALBUKHR Pi Auth Core is invalid.");
    return auth;
  }

  function normalizeNetwork(network) {
    const normalized = String(network || "").trim().toLowerCase();
    if (normalized !== "mainnet" && normalized !== "testnet") throw new Error("Invalid ALBUKHR network.");
    return normalized;
  }

  function validateUser(user) {
    if (!user) throw new Error("No authenticated ALBUKHR user.");
    if (!user.id) throw new Error("Authenticated ALBUKHR user ID is missing.");
    if (!user.pi_uid) throw new Error("Authenticated Pi UID is missing.");
    if (!user.username) throw new Error("Authenticated Pi username is missing.");
    if (!user.network) throw new Error("Authenticated user network is missing.");
    return true;
  }

  function validateEnvironment(user) {
    const environment = getEnvironmentCore();
    const environmentNetwork = normalizeNetwork(environment.getNetwork());
    const userNetwork = normalizeNetwork(user.network);

    if (environmentNetwork !== userNetwork) {
      throw new Error("Authenticated user network does not match the current ALBUKHR environment.");
    }

    if (user.environment) {
      const environmentKey = String(environment.getKey() || "").trim().toLowerCase();
      const userEnvironment = String(user.environment || "").trim().toLowerCase();
      if (environmentKey !== userEnvironment) {
        throw new Error("Authenticated user environment does not match the current ALBUKHR environment.");
      }
    }

    return true;
  }

  function buildPageUser(user) {
    return Object.freeze({
      id: user.id,
      pi_uid: user.pi_uid,
      username: user.username,
      wallet_address: user.wallet_address || null,
      environment: user.environment,
      network: user.network
    });
  }

  function applyAuthenticatedState(user) {
    document.documentElement.dataset.albukhrAuth = "authenticated";
    document.documentElement.dataset.albukhrUserId = user.id;
    document.documentElement.dataset.albukhrNetwork = user.network;
    document.documentElement.dataset.albukhrEnvironment = user.environment;
  }

  function clearAuthenticatedState() {
    document.documentElement.removeAttribute("data-albukhr-auth");
    document.documentElement.removeAttribute("data-albukhr-user-id");
    document.documentElement.removeAttribute("data-albukhr-network");
    document.documentElement.removeAttribute("data-albukhr-environment");
  }

  function redirectToLogin(redirectUrl = "login.html") {
    if (!redirectUrl) return;

    const currentUrl = window.location.href;
    let targetUrl;
    try {
      targetUrl = new URL(redirectUrl, currentUrl);
    } catch (error) {
      console.error("❌ Invalid login redirect URL:", redirectUrl);
      return;
    }

    const currentPath = window.location.pathname;
    const targetPath = targetUrl.pathname;
    if (currentPath === targetPath) return;
    window.location.replace(targetUrl.href);
  }

  function dispatchAuthenticatedEvent(user) {
    window.dispatchEvent(new CustomEvent("albukhr:authenticated", {
      detail: Object.freeze({
        user,
        userId: user.id,
        piUid: user.pi_uid,
        username: user.username,
        network: user.network,
        environment: user.environment
      })
    }));
  }

  function dispatchFailureEvent(error) {
    window.dispatchEvent(new CustomEvent("albukhr:auth-guard-failed", {
      detail: { error }
    }));
  }

  async function protectPage(options = {}) {
    if (protectionCompleted && protectedUser) return protectedUser;
    if (protectionPromise) return protectionPromise;

    const redirectUrl = options.redirectUrl || "login.html";

    protectionPromise = (async function () {
      try {
        const environment = getEnvironmentCore();
        const environmentNetwork = normalizeNetwork(environment.getNetwork());
        const auth = getPiAuthCore();

        console.info("🔐 Protecting ALBUKHR page.", {
          environment: environment.getName(),
          network: environmentNetwork
        });

        const authenticatedUser = await auth.ensurePiAuth();
        validateUser(authenticatedUser);
        validateEnvironment(authenticatedUser);

        protectedUser = buildPageUser(authenticatedUser);
        applyAuthenticatedState(protectedUser);
        protectionCompleted = true;
        dispatchAuthenticatedEvent(protectedUser);

        console.info("✅ ALBUKHR page access granted.", {
          user_id: protectedUser.id,
          username: protectedUser.username,
          network: protectedUser.network
        });

        return protectedUser;
      } catch (error) {
        protectedUser = null;
        protectionCompleted = false;
        clearAuthenticatedState();
        console.error("❌ ALBUKHR page access denied.", error);
        dispatchFailureEvent(error);

        // Pi Browser mismatch is an expected browser-context restriction.
        // Keep the current URL and the shared explanatory notice in place;
        // redirecting to login would only create another failed auth attempt.
        if (isPiBrowserRequiredError(error)) return null;

        redirectToLogin(redirectUrl);
        return null;
      } finally {
        protectionPromise = null;
      }
    })();

    return protectionPromise;
  }

  async function requirePageAuth(options = {}) {
    return protectPage(options);
  }

  function getCurrentUser() { return protectedUser; }
  function getCurrentUserId() { return protectedUser ? protectedUser.id : null; }
  function getPiUid() { return protectedUser ? protectedUser.pi_uid : null; }
  function getUsername() { return protectedUser ? protectedUser.username : null; }
  function getNetwork() { return protectedUser ? protectedUser.network : null; }
  function getEnvironment() { return protectedUser ? protectedUser.environment : null; }

  function isProtected() {
    return protectionCompleted === true && protectedUser !== null;
  }

  async function waitForAuth() {
    if (protectionCompleted && protectedUser) return protectedUser;
    return protectPage();
  }

  function reset() {
    protectedUser = null;
    protectionCompleted = false;
    protectionPromise = null;
    clearAuthenticatedState();
  }

  const PageAuthGuard = Object.freeze({
    protectPage,
    requirePageAuth,
    waitForAuth,
    getCurrentUser,
    getCurrentUserId,
    getPiUid,
    getUsername,
    getNetwork,
    getEnvironment,
    isProtected,
    reset
  });

  window.AlbukhrPageAuthGuard = PageAuthGuard;

  function initialize() {
    protectPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})(window);
