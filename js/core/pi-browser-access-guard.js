/* =========================================================
   ALBUKHR SHARED PI BROWSER ACCESS GUARD
   File: js/core/pi-browser-access-guard.js

   Purpose:
   - Show one consistent Pi Browser-required notice for Pi-authenticated routes.
   - Intercept in-app links to protected ALBUKHR destinations before navigation.
   - Keep public pages, documents, policy pages and public channels accessible.
   - Provide a clear current-URL copy action for opening the same page in Pi Browser.

   Important:
   - This is a user-experience gate, not an authentication/security authority.
   - Pi identity and authorization remain verified by the existing Pi Auth Core
     and trusted Mainnet API. User-Agent values can be spoofed.
   - Do not infer Pi Browser support from window.Pi alone: the SDK script can
     load in ordinary browsers too.
========================================================= */
(function (window, document) {
  "use strict";

  if (window.AlbukhrPiBrowserGuard) return;

  const MODAL_ID = "albukhrPiBrowserRequired";
  const STYLE_ID = "albukhrPiBrowserRequiredStyles";
  const PROTECTED_PATHS = new Set([
    "index.html",
    "login.html",
    "services.html",
    "investor-dashboard.html",
    "wallet.html",
    "transactions.html",
    "withdraw.html",
    "user-profile.html",
    "project.html",
    "contributor.html",
    "contributor-onboarding.html",
    "contributor-internal-dashboard.html",
    "external-create.html",
    "external-project-dashboard.html",
    "external-project-detail.html",
    "external-project-funding.html",
    "external-project-owner-dashboard.html",
    "pi-dapp-service-v2.html",
    "my-dapp-requests-v2.html"
  ]);
  const ALBUKHR_APP_HOSTS = new Set([
    "app.albukhr.com",
    "test.albukhr.com"
  ]);

  let modalNode = null;
  let lastFocusedElement = null;

  function userAgent() {
    return String(window.navigator && window.navigator.userAgent || "");
  }

  // Pi Browser appends the PiBrowser product token to its User-Agent.
  // Do not use window.Pi as a detector: the SDK bundle is publicly loadable.
  function isPiBrowser() {
    return /pi\s?-?browser|pibrowser/i.test(userAgent());
  }

  function pathName(url) {
    try {
      return new URL(url, window.location.href).pathname.split("/").filter(Boolean).pop() || "index.html";
    } catch (_) {
      return "";
    }
  }

  function isProtectedPath(url) {
    return PROTECTED_PATHS.has(pathName(url));
  }

  function isProtectedDestination(url) {
    try {
      const target = new URL(url, window.location.href);
      const currentHost = String(window.location.hostname || "").toLowerCase();
      const targetHost = target.hostname.toLowerCase();
      const sameOrigin = target.origin === window.location.origin;
      const knownAlbukhrHost = ALBUKHR_APP_HOSTS.has(targetHost);
      if (!sameOrigin && !knownAlbukhrHost) return false;
      // Root app URL is the authenticated Mainnet home.
      if (target.pathname === "/" && (sameOrigin || targetHost === "app.albukhr.com")) return true;
      return isProtectedPath(target.href) && (sameOrigin || knownAlbukhrHost || currentHost === targetHost);
    } catch (_) {
      return false;
    }
  }

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${MODAL_ID}{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(8,28,18,.72);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);font-family:Arial,Helvetica,sans-serif;box-sizing:border-box}
      #${MODAL_ID} *{box-sizing:border-box}
      #${MODAL_ID} .albukhr-pi-browser-card{width:min(100%,440px);background:#fff;border:1px solid #d7e8dc;border-radius:20px;padding:24px 20px 20px;box-shadow:0 22px 70px rgba(0,0,0,.28);color:#1e3026;text-align:left}
      #${MODAL_ID} .albukhr-pi-browser-icon{width:54px;height:54px;border-radius:16px;display:grid;place-items:center;background:#eaf6ee;color:#087a3e;font-size:27px;font-weight:800;margin-bottom:15px}
      #${MODAL_ID} h2{margin:0 0 10px;color:#075f32;font-size:21px;line-height:1.25}
      #${MODAL_ID} p{margin:0 0 12px;color:#45574d;font-size:14px;line-height:1.55}
      #${MODAL_ID} .albukhr-pi-browser-ha{padding-top:10px;border-top:1px solid #e5eee8}
      #${MODAL_ID} .albukhr-pi-browser-actions{display:grid;grid-template-columns:1fr;gap:9px;margin-top:18px}
      #${MODAL_ID} button{min-height:46px;border-radius:11px;padding:11px 14px;font-size:14px;font-weight:700;cursor:pointer;border:1px solid #087a3e}
      #${MODAL_ID} .albukhr-pi-browser-primary{background:#087a3e;color:#fff}
      #${MODAL_ID} .albukhr-pi-browser-secondary{background:#fff;color:#087a3e}
      #${MODAL_ID} .albukhr-pi-browser-foot{margin:14px 0 0;font-size:11px;color:#738178;line-height:1.45}
      body.albukhr-pi-browser-blocked{overflow:hidden!important}
      @media(max-width:420px){#${MODAL_ID}{padding:14px}#${MODAL_ID} .albukhr-pi-browser-card{padding:20px 17px 17px;border-radius:17px}#${MODAL_ID} h2{font-size:19px}}
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function copyCurrentUrl() {
    const value = String(window.location.href || "");
    if (window.navigator && window.navigator.clipboard && typeof window.navigator.clipboard.writeText === "function") {
      return window.navigator.clipboard.writeText(value).then(function () {
        const button = document.getElementById("albukhrPiBrowserCopy");
        if (button) button.textContent = "Link copied";
      }).catch(function () {
        fallbackCopy(value);
      });
    }
    fallbackCopy(value);
    return Promise.resolve();
  }

  function fallbackCopy(value) {
    const field = document.createElement("textarea");
    field.value = value;
    field.setAttribute("readonly", "readonly");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    try { document.execCommand("copy"); } catch (_) {}
    field.remove();
    const button = document.getElementById("albukhrPiBrowserCopy");
    if (button) button.textContent = "Copy link again";
  }

  function showNotice() {
    addStyles();
    const existing = document.getElementById(MODAL_ID);
    if (existing) {
      modalNode = existing;
      existing.hidden = false;
      return existing;
    }

    lastFocusedElement = document.activeElement || null;
    const overlay = document.createElement("div");
    overlay.id = MODAL_ID;
    overlay.setAttribute("role", "alertdialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "albukhrPiBrowserTitle");
    overlay.setAttribute("aria-describedby", "albukhrPiBrowserDescription");

    const card = document.createElement("section");
    card.className = "albukhr-pi-browser-card";

    const icon = document.createElement("div");
    icon.className = "albukhr-pi-browser-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "π";

    const title = document.createElement("h2");
    title.id = "albukhrPiBrowserTitle";
    title.textContent = "Pi Browser Required";

    const description = document.createElement("p");
    description.id = "albukhrPiBrowserDescription";
    description.textContent = "This ALBUKHR feature requires Pi authentication. Open this same link in Pi Browser to verify your Pi identity and continue.";

    const hausa = document.createElement("p");
    hausa.className = "albukhr-pi-browser-ha";
    hausa.textContent = "Wannan aikin ALBUKHR yana bukatar Pi authentication. Ka bude wannan adireshi a Pi Browser domin tabbatar da Pi identity ɗinka da ci gaba.";

    const actions = document.createElement("div");
    actions.className = "albukhr-pi-browser-actions";

    const copy = document.createElement("button");
    copy.id = "albukhrPiBrowserCopy";
    copy.type = "button";
    copy.className = "albukhr-pi-browser-primary";
    copy.textContent = "Copy link for Pi Browser";
    copy.addEventListener("click", copyCurrentUrl);

    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "albukhr-pi-browser-secondary";
    retry.textContent = "I have opened Pi Browser — try again";
    retry.addEventListener("click", function () {
      window.location.reload();
    });

    const foot = document.createElement("p");
    foot.className = "albukhr-pi-browser-foot";
    foot.textContent = "Public documents, project information and official ALBUKHR channels remain accessible without Pi authentication.";

    actions.appendChild(copy);
    actions.appendChild(retry);
    card.appendChild(icon);
    card.appendChild(title);
    card.appendChild(description);
    card.appendChild(hausa);
    card.appendChild(actions);
    card.appendChild(foot);
    overlay.appendChild(card);

    overlay.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
      }
    });

    document.body.appendChild(overlay);
    document.body.classList.add("albukhr-pi-browser-blocked");
    modalNode = overlay;
    copy.focus({ preventScroll: true });
    return overlay;
  }

  function requirePiBrowser() {
    if (isPiBrowser()) return true;
    showNotice();
    const error = new Error("PI_BROWSER_REQUIRED");
    error.code = "PI_BROWSER_REQUIRED";
    throw error;
  }

  function onAuthRequiredEvent() {
    if (!isPiBrowser()) showNotice();
  }

  function installLinkInterception() {
    if (document.documentElement.dataset.albukhrPiLinkGuard === "ready") return;
    document.documentElement.dataset.albukhrPiLinkGuard = "ready";

    document.addEventListener("click", function (event) {
      if (isPiBrowser()) return;
      const target = event.target && event.target.closest
        ? event.target.closest("a[href], [data-pi-auth-required='true']")
        : null;
      if (!target) return;

      const href = target.getAttribute("href");
      const explicitlyProtected = target.getAttribute("data-pi-auth-required") === "true";
      if (!explicitlyProtected && (!href || !isProtectedDestination(href))) return;

      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();
      showNotice();
    }, true);
  }

  function protectCurrentRoute() {
    if (!isPiBrowser() && isProtectedPath(window.location.href)) showNotice();
  }

  const api = Object.freeze({
    isPiBrowser,
    isProtectedPath,
    isProtectedDestination,
    requirePiBrowser,
    showNotice,
    protectedPaths: Object.freeze(Array.from(PROTECTED_PATHS))
  });

  window.AlbukhrPiBrowserGuard = api;
  window.addEventListener("albukhr:pi-browser-required", onAuthRequiredEvent);
  installLinkInterception();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", protectCurrentRoute, { once: true });
  } else {
    protectCurrentRoute();
  }
})(window, document);
