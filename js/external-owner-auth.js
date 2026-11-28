/* ALBUKHR External Owner Authenticator
 * Mainnet External Owner Supabase Auth, identity binding and TOTP step-up.
 * Supabase Auth state is intentionally memory-only through ALBUKHR Supabase Core.
 */
(function (window, document) {
  "use strict";

  if (window.AlbukhrExternalOwnerAuth) return;

  const state = {
    applicationId: null,
    email: "",
    authUserId: null,
    bindingActive: false,
    stepUpReady: false,
    busy: false,
    factorId: null,
    challengeId: null,
    factorPurpose: "verify",
    qrCode: null,
    secret: null,
    lastStatus: null
  };

  const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const $ = (id) => document.getElementById(id);

  function authClient() {
    const core = window.ALBUKHR_SUPABASE;
    if (!core || typeof core.isNetwork !== "function" || !core.isNetwork("mainnet") || !core.auth) {
      throw new Error("Mainnet Supabase Auth is not available on this page.");
    }
    return core.auth;
  }

  function apiClient() {
    if (!window.AlbukhrApi || typeof window.AlbukhrApi.post !== "function") {
      throw new Error("ALBUKHR Mainnet API is unavailable.");
    }
    return window.AlbukhrApi;
  }

  function currentApplicationId() {
    const value = new URLSearchParams(window.location.search).get("application_id");
    const id = String(value || "").trim();
    if (!UUID_PATTERN.test(id)) throw new Error("External Project application ID is invalid.");
    return id;
  }

  function setMessage(message, isError) {
    const target = $("owner-auth-message");
    if (!target) return;
    target.textContent = message || "";
    target.classList.toggle("error", Boolean(isError));
  }

  function setBusy(busy) {
    state.busy = Boolean(busy);
    ["owner-auth-send-code", "owner-auth-verify-email", "owner-auth-bind", "owner-auth-mfa-start", "owner-auth-mfa-backup", "owner-auth-mfa-verify", "owner-auth-signout"]
      .forEach((id) => { const node = $(id); if (node) node.disabled = state.busy; });
  }

  function dispatchState() {
    window.dispatchEvent(new CustomEvent("albukhr:external-owner-auth-state", {
      detail: {
        ready: state.stepUpReady,
        bindingActive: state.bindingActive,
        busy: state.busy,
        status: state.lastStatus
      }
    }));
    renderState();
  }

  function renderState() {
    const login = $("owner-auth-login");
    const linked = $("owner-auth-linked");
    const badge = $("owner-auth-badge");
    const stateText = $("owner-auth-state");
    const bindButton = $("owner-auth-bind");
    const mfaSection = $("owner-auth-mfa");
    const bindingNote = $("owner-auth-binding-note");
    if (!login || !linked) return;

    const signedIn = Boolean(state.authUserId);
    login.hidden = signedIn;
    linked.hidden = !signedIn;

    if (badge) {
      badge.textContent = state.stepUpReady ? "AAL2 verified" :
        state.bindingActive ? "Identity linked — MFA required" :
          signedIn ? "Email verified — link identity" : "Owner verification required";
      badge.classList.toggle("ready", state.stepUpReady);
    }
    if (stateText) {
      stateText.textContent = state.stepUpReady
        ? "Pi identity, Owner Auth binding and fresh TOTP step-up are verified for this session."
        : state.bindingActive
          ? "Owner identity is linked. Complete a fresh TOTP verification to enable funding submission."
          : "Your verified Supabase account must be securely linked to the Pi identity already verified on this page.";
    }
    if (bindButton) bindButton.hidden = !signedIn || state.bindingActive;
    if (bindingNote) bindingNote.hidden = !state.bindingActive;
    if (mfaSection) mfaSection.hidden = !state.bindingActive;

    const start = $("owner-auth-mfa-start");
    if (start) start.textContent = state.stepUpReady ? "Authenticator verified" : "Set up / verify authenticator";
    if (start) start.disabled = state.busy || state.stepUpReady;
    const backup = $("owner-auth-mfa-backup");
    if (backup) backup.hidden = !state.stepUpReady;
    if (backup) backup.disabled = state.busy;
  }

  function injectPanel() {
    if ($("owner-auth-panel")) return;
    const panel = document.createElement("section");
    panel.id = "owner-auth-panel";
    panel.className = "owner-auth-card";
    panel.innerHTML = `
      <div class="owner-auth-heading">
        <div>
          <span class="owner-auth-kicker">OWNER SECURITY</span>
          <h2>Owner Identity &amp; Authenticator</h2>
        </div>
        <span id="owner-auth-badge" class="owner-auth-badge">Owner verification required</span>
      </div>
      <p class="owner-auth-intro">Pi authentication proves your ALBUKHR identity. A separate verified email-based Supabase Auth account and a TOTP authenticator provide the additional security required for funding submission.</p>
      <div id="owner-auth-login" class="owner-auth-stack">
        <label for="owner-auth-email">Owner email address</label>
        <input id="owner-auth-email" type="email" autocomplete="email" maxlength="254" placeholder="Enter an email address you control">
        <button id="owner-auth-send-code" type="button">Send email verification code</button>
        <div id="owner-auth-email-code-wrap" hidden>
          <label for="owner-auth-email-code">Email verification code</label>
          <input id="owner-auth-email-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="Enter the code from your email">
          <button id="owner-auth-verify-email" type="button">Verify email and continue</button>
        </div>
      </div>
      <div id="owner-auth-linked" class="owner-auth-stack" hidden>
        <p id="owner-auth-state" class="owner-auth-state"></p>
        <div id="owner-auth-binding-note" class="owner-auth-note" hidden>Your verified Supabase Auth account is linked to the Pi identity for this approved Mainnet External Project.</div>
        <button id="owner-auth-bind" type="button">Link verified Supabase account to Pi identity</button>
        <div id="owner-auth-mfa" class="owner-auth-mfa" hidden>
          <button id="owner-auth-mfa-start" type="button">Set up / verify authenticator</button>
          <button id="owner-auth-mfa-backup" class="owner-auth-secondary" type="button" hidden>Add a backup authenticator</button>
          <div id="owner-auth-totp-setup" class="owner-auth-totp-setup" hidden>
            <p>Scan this QR code using an authenticator app, or enter the setup key manually. The key is shown only in this active page session.</p>
            <img id="owner-auth-qr" alt="Authenticator setup QR code" hidden>
            <code id="owner-auth-secret" class="owner-auth-secret"></code>
          </div>
          <div id="owner-auth-totp-verify" class="owner-auth-stack" hidden>
            <label for="owner-auth-totp-code">6-digit authenticator code</label>
            <input id="owner-auth-totp-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000">
            <button id="owner-auth-mfa-verify" type="button">Verify authenticator</button>
          </div>
        </div>
        <button id="owner-auth-signout" class="owner-auth-secondary" type="button">Sign out of Owner Auth</button>
      </div>
      <p id="owner-auth-message" class="owner-auth-message" role="status" aria-live="polite"></p>
      <p class="owner-auth-footnote">The Owner Auth session is memory-only. Reloading this page requires a new email verification and, where enrolled, a new TOTP verification. No Pi token, Supabase token or TOTP secret is stored in browser storage.</p>
    `;
    const status = $("status");
    if (status?.parentNode) status.insertAdjacentElement("afterend", panel);
    else document.querySelector("main")?.prepend(panel);
  }

  async function getSession() {
    const result = await authClient().getSession();
    if (result?.error) throw new Error("Owner Auth session could not be read.");
    return result?.data?.session || null;
  }

  async function getAccessToken() {
    const session = await getSession();
    const token = String(session?.access_token || "").trim();
    if (!token) throw new Error("Verify your Owner email address first.");
    return token;
  }

  async function postOwner(path, body) {
    return apiClient().post(path, body || {});
  }

  async function refreshStatus() {
    const session = await getSession();
    if (!session?.user?.id || !session?.access_token) {
      state.authUserId = null;
      state.bindingActive = false;
      state.stepUpReady = false;
      state.lastStatus = null;
      dispatchState();
      return null;
    }

    state.authUserId = String(session.user.id);
    state.stepUpReady = false;
    const response = await postOwner(
      `/api/external-project/${encodeURIComponent(state.applicationId)}/owner-auth/status`,
      { supabase_access_token: session.access_token }
    );
    state.lastStatus = response || null;
    state.bindingActive = response?.binding_active === true;
    state.stepUpReady = state.bindingActive === true &&
      response?.assurance_level === "aal2" &&
      response?.step_up_fresh === true &&
      response?.step_up_policy_configured === true;
    dispatchState();
    return response;
  }

  async function sendEmailCode() {
    const email = String($("owner-auth-email")?.value || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      throw new Error("Enter a valid email address that you control.");
    }
    const result = await authClient().signInWithOtp({
      email,
      options: { shouldCreateUser: true }
    });
    if (result?.error) throw new Error(result.error.message || "Email verification could not be sent.");
    state.email = email;
    $("owner-auth-email-code-wrap").hidden = false;
    setMessage("Verification code sent. Check your email and enter the code here.", false);
  }

  async function verifyEmailCode() {
    const email = state.email || String($("owner-auth-email")?.value || "").trim().toLowerCase();
    const code = String($("owner-auth-email-code")?.value || "").trim();
    if (!email || !/^\d{6,8}$/.test(code)) throw new Error("Enter the current email verification code.");
    const result = await authClient().verifyOtp({ email, token: code, type: "email" });
    if (result?.error || !result?.data?.session?.user?.id) {
      throw new Error(result?.error?.message || "Owner email verification failed.");
    }
    state.authUserId = String(result.data.session.user.id);
    setMessage("Email verified. Checking your Mainnet Owner identity binding…", false);
    await refreshStatus();
    if (state.bindingActive) {
      setMessage("Owner identity binding found. Complete TOTP verification if this session is not yet AAL2.", false);
    } else {
      setMessage("Email verified. Link this Supabase account to your verified Pi identity.", false);
    }
  }

  async function bindIdentity() {
    const token = await getAccessToken();
    const challenge = await postOwner(
      `/api/external-project/${encodeURIComponent(state.applicationId)}/owner-auth/binding/challenge`,
      { supabase_access_token: token }
    );
    if (challenge?.already_bound === true) {
      await refreshStatus();
      setMessage("This Owner identity is already linked to this Supabase account.", false);
      return;
    }
    if (!challenge?.challenge_id || !challenge?.challenge_token) {
      throw new Error("The Owner identity challenge could not be created.");
    }
    const completed = await postOwner(
      `/api/external-project/${encodeURIComponent(state.applicationId)}/owner-auth/binding/complete`,
      {
        supabase_access_token: token,
        challenge_id: challenge.challenge_id,
        challenge_token: challenge.challenge_token
      }
    );
    if (completed?.binding_active !== true) throw new Error("Owner identity binding was not activated.");
    await refreshStatus();
    setMessage("Owner identity binding completed. Set up or verify your authenticator next.", false);
  }

  async function startMfa() {
    if (!state.bindingActive) throw new Error("Link your Owner Auth account to the Pi identity first.");
    const auth = authClient();
    const listed = await auth.mfa.listFactors();
    if (listed?.error) throw new Error("Authenticator factors could not be loaded.");
    const factors = Array.isArray(listed?.data?.totp) ? listed.data.totp : [];
    const verified = factors.find((factor) => factor?.status === "verified");

    if (verified) {
      state.factorId = String(verified.id);
      state.factorPurpose = "verify";
      state.qrCode = null;
      state.secret = null;
      $("owner-auth-totp-setup").hidden = true;
      if ($("owner-auth-qr")) { $("owner-auth-qr").removeAttribute("src"); $("owner-auth-qr").hidden = true; }
      if ($("owner-auth-secret")) $("owner-auth-secret").textContent = "";
    } else {
      // Unverified factors are not removed here: deleting authenticators is a
      // separate account-security action. Limit repeated abandoned enrollments.
      const pending = factors.filter((entry) => entry?.status === "unverified");
      if (pending.length >= 3) throw new Error("Several unfinished authenticator enrollments exist. Contact ALBUKHR support before trying again.");
      const enrolled = await auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "ALBUKHR External Owner Authenticator"
      });
      if (enrolled?.error || !enrolled?.data?.id) throw new Error("Authenticator enrollment could not be started.");
      state.factorId = String(enrolled.data.id);
      state.factorPurpose = "enroll";
      state.qrCode = String(enrolled.data.totp?.qr_code || "");
      state.secret = String(enrolled.data.totp?.secret || "");
      const setup = $("owner-auth-totp-setup");
      const qr = $("owner-auth-qr");
      const secret = $("owner-auth-secret");
      if (qr && state.qrCode) {
        qr.src = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(state.qrCode)}`;
        qr.hidden = false;
      } else if (qr) {
        qr.removeAttribute("src");
        qr.hidden = true;
      }
      if (secret) secret.textContent = state.secret || "QR setup data was not returned by Supabase.";
      if (setup) setup.hidden = false;
    }

    const challenge = await auth.mfa.challenge({ factorId: state.factorId });
    if (challenge?.error || !challenge?.data?.id) throw new Error("Authenticator challenge could not be created.");
    state.challengeId = String(challenge.data.id);
    $("owner-auth-totp-verify").hidden = false;
    $("owner-auth-totp-code").value = "";
    $("owner-auth-mfa-verify").textContent = state.factorPurpose === "enroll"
      ? "Verify and enable authenticator"
      : "Verify authenticator step-up";
    setMessage(state.factorPurpose === "enroll"
      ? "Scan the QR code and enter the current six-digit code to enable TOTP."
      : "Enter the current six-digit code from your verified authenticator.", false);
  }

  async function addBackupMfa() {
    if (!state.stepUpReady) throw new Error("Verify your primary authenticator before adding a backup factor.");
    const auth = authClient();
    const listed = await auth.mfa.listFactors();
    if (listed?.error) throw new Error("Authenticator factors could not be checked.");
    const verified = (Array.isArray(listed?.data?.totp) ? listed.data.totp : [])
      .filter((factor) => factor?.status === "verified");
    if (verified.length >= 2) throw new Error("Two verified authenticators are already enrolled for this account.");

    const enrolled = await auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "ALBUKHR External Owner Backup Authenticator"
    });
    if (enrolled?.error || !enrolled?.data?.id) throw new Error("Backup authenticator enrollment could not be started.");
    state.factorId = String(enrolled.data.id);
    state.factorPurpose = "backup";
    state.qrCode = String(enrolled.data.totp?.qr_code || "");
    state.secret = String(enrolled.data.totp?.secret || "");
    const qr = $("owner-auth-qr");
    const secret = $("owner-auth-secret");
    if (qr && state.qrCode) {
      qr.src = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(state.qrCode)}`;
      qr.hidden = false;
    } else if (qr) {
      qr.removeAttribute("src");
      qr.hidden = true;
    }
    if (secret) secret.textContent = state.secret || "QR setup data was not returned by Supabase.";
    $("owner-auth-totp-setup").hidden = false;

    const challenge = await auth.mfa.challenge({ factorId: state.factorId });
    if (challenge?.error || !challenge?.data?.id) throw new Error("Backup authenticator challenge could not be created.");
    state.challengeId = String(challenge.data.id);
    $("owner-auth-totp-verify").hidden = false;
    $("owner-auth-totp-code").value = "";
    $("owner-auth-mfa-verify").textContent = "Verify backup authenticator";
    setMessage("Add this second authenticator on a separate trusted device, then enter its current six-digit code.", false);
  }

  async function verifyMfa() {
    if (!state.factorId || !state.challengeId) throw new Error("Request a new authenticator challenge first.");
    const code = String($("owner-auth-totp-code")?.value || "").trim();
    if (!/^\d{6}$/.test(code)) throw new Error("Enter the current six-digit authenticator code.");
    const result = await authClient().mfa.verify({
      factorId: state.factorId,
      challengeId: state.challengeId,
      code
    });
    state.challengeId = null;
    if (result?.error) throw new Error("Authenticator verification failed. Request a new code and try again.");
    await refreshStatus();
    if (state.stepUpReady) {
      setMessage(state.factorPurpose === "backup"
        ? "Backup authenticator verified. Two verified TOTP factors are now available for recovery."
        : "TOTP verified. Fresh Owner AAL2 step-up is active for this session.", false);
      $("owner-auth-totp-verify").hidden = true;
      $("owner-auth-totp-setup").hidden = true;
      state.qrCode = null;
      state.secret = null;
      if ($("owner-auth-qr")) { $("owner-auth-qr").removeAttribute("src"); $("owner-auth-qr").hidden = true; }
      if ($("owner-auth-secret")) $("owner-auth-secret").textContent = "";
    } else {
      setMessage("Authenticator verification succeeded, but the server has not confirmed a fresh Mainnet Owner AAL2 state. Refresh verification.", true);
    }
  }

  async function signOut() {
    try { await authClient().signOut({ scope: "local" }); } catch (_) {}
    state.email = "";
    state.authUserId = null;
    state.bindingActive = false;
    state.stepUpReady = false;
    state.factorId = null;
    state.challengeId = null;
    state.qrCode = null;
    state.secret = null;
    state.lastStatus = null;
    if ($("owner-auth-email")) $("owner-auth-email").value = "";
    if ($("owner-auth-email-code")) $("owner-auth-email-code").value = "";
    if ($("owner-auth-email-code-wrap")) $("owner-auth-email-code-wrap").hidden = true;
    if ($("owner-auth-totp-verify")) $("owner-auth-totp-verify").hidden = true;
    if ($("owner-auth-totp-setup")) $("owner-auth-totp-setup").hidden = true;
    if ($("owner-auth-qr")) { $("owner-auth-qr").removeAttribute("src"); $("owner-auth-qr").hidden = true; }
    if ($("owner-auth-secret")) $("owner-auth-secret").textContent = "";
    setMessage("Owner Auth session ended.", false);
    dispatchState();
  }

  async function submitFundingPlan() {
    await refreshStatus();
    if (!state.stepUpReady || !state.bindingActive) {
      throw new Error("Complete Owner identity binding and fresh TOTP verification before submission.");
    }
    const token = await getAccessToken();
    return postOwner(
      `/api/external-project/${encodeURIComponent(state.applicationId)}/funding-plan/submit`,
      { supabase_access_token: token }
    );
  }

  function bindEvents() {
    $("owner-auth-send-code").addEventListener("click", async () => {
      setBusy(true);
      try { await sendEmailCode(); } catch (error) { setMessage(error.message || "Email verification failed.", true); }
      finally { setBusy(false); }
    });
    $("owner-auth-verify-email").addEventListener("click", async () => {
      setBusy(true);
      try { await verifyEmailCode(); } catch (error) { setMessage(error.message || "Owner email verification failed.", true); }
      finally { setBusy(false); }
    });
    $("owner-auth-bind").addEventListener("click", async () => {
      setBusy(true);
      try { await bindIdentity(); } catch (error) { setMessage(error.message || "Owner identity binding failed.", true); }
      finally { setBusy(false); }
    });
    $("owner-auth-mfa-start").addEventListener("click", async () => {
      setBusy(true);
      try { await startMfa(); } catch (error) { setMessage(error.message || "Authenticator setup failed.", true); }
      finally { setBusy(false); }
    });
    $("owner-auth-mfa-backup").addEventListener("click", async () => {
      setBusy(true);
      try { await addBackupMfa(); } catch (error) { setMessage(error.message || "Backup authenticator setup failed.", true); }
      finally { setBusy(false); }
    });
    $("owner-auth-mfa-verify").addEventListener("click", async () => {
      setBusy(true);
      try { await verifyMfa(); } catch (error) { setMessage(error.message || "Authenticator verification failed.", true); }
      finally { setBusy(false); }
    });
    $("owner-auth-signout").addEventListener("click", signOut);
  }

  async function initialize() {
    injectPanel();
    bindEvents();
    try {
      state.applicationId = currentApplicationId();
      const env = window.ALBukhrEnvironment;
      if (!env || !env.isKnown?.() || String(env.getNetwork()).toLowerCase() !== "mainnet") {
        throw new Error("Owner Auth is available on Mainnet only.");
      }
      // Pi identity is a prerequisite. The existing page guard owns Pi sign-in.
      await window.AlbukhrPageAuthGuard.waitForAuth();
      await refreshStatus().catch(() => null);
      setMessage("Owner Auth is ready. Verify your email account to continue.", false);
    } catch (error) {
      setMessage(error.message || "Owner Auth could not initialize.", true);
    }
    dispatchState();
  }

  const api = Object.freeze({
    isStepUpReady: () => state.stepUpReady === true,
    isBindingActive: () => state.bindingActive === true,
    refresh: refreshStatus,
    submitFundingPlan,
    signOut
  });
  window.AlbukhrExternalOwnerAuth = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})(window, document);
