"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/core/pi-browser-access-guard.js"), "utf8");

function buildGuard(userAgent, pathname = "/index.html") {
  const listeners = {};
  const docListeners = {};
  const elements = new Map();
  const html = { dataset: {}, appendChild() {} };
  const body = { classList: { add() {} }, appendChild(node) { elements.set(node.id, node); }, append() {} };
  const head = { appendChild(node) { elements.set(node.id, node); } };
  const document = {
    readyState: "complete",
    documentElement: html,
    body,
    head,
    activeElement: null,
    navigator: { userAgent },
    getElementById(id) { return elements.get(id) || null; },
    createElement(tag) {
      const node = {
        tagName: tag.toUpperCase(), style: {}, dataset: {}, children: [], attributes: {},
        classList: { add() {} },
        setAttribute(k, v) { this.attributes[k] = v; },
        appendChild(child) { this.children.push(child); },
        addEventListener(type, fn) { (this.listeners ||= {})[type] = fn; },
        focus() {}, select() {}, remove() {}
      };
      return node;
    },
    addEventListener(type, fn) { docListeners[type] = fn; },
    execCommand() { return true; }
  };
  const window = {
    navigator: { userAgent, clipboard: null },
    location: { href: "https://app.albukhr.com" + pathname, pathname, hostname: "app.albukhr.com", origin: "https://app.albukhr.com", reload() {} },
    document,
    URL,
    addEventListener(type, fn) { listeners[type] = fn; },
    dispatchEvent() {},
    setTimeout,
    clearTimeout
  };
  const context = { window, document, URL, console, Set, Object, String, Promise, Error };
  vm.runInNewContext(source, context, { filename: "pi-browser-access-guard.js" });
  return { api: window.AlbukhrPiBrowserGuard, elements, document, listeners, docListeners };
}

test("recognizes Pi Browser User-Agent", () => {
  const { api } = buildGuard("Mozilla/5.0 Android PiBrowser/1.6.0");
  assert.equal(api.isPiBrowser(), true);
});

test("does not treat normal Chrome as Pi Browser", () => {
  const { api } = buildGuard("Mozilla/5.0 Android Chrome/131.0 Mobile Safari/537.36");
  assert.equal(api.isPiBrowser(), false);
});

test("protects authenticated routes but not public documents", () => {
  const { api } = buildGuard("PiBrowser/1.6.0");
  assert.equal(api.isProtectedPath("https://app.albukhr.com/contributor.html"), true);
  assert.equal(api.isProtectedPath("https://app.albukhr.com/whitepaper.html"), false);
  assert.equal(api.isProtectedPath("https://app.albukhr.com/privacy-policy.html"), false);
});

test("rejects Pi authentication in a normal browser and raises the notice", () => {
  const { api } = buildGuard("Mozilla/5.0 Chrome/131.0", "/marketplace.html");
  assert.throws(() => api.requirePiBrowser(), error => error.code === "PI_BROWSER_REQUIRED");
});

test("allows Pi authentication in Pi Browser", () => {
  const { api } = buildGuard("Mozilla/5.0 Android PiBrowser/1.6.0");
  assert.equal(api.requirePiBrowser(), true);
});

test("protects Mainnet and Testnet ALBUKHR auth links but excludes documents", () => {
  const { api } = buildGuard("Mozilla/5.0 Chrome/131.0");
  assert.equal(api.isProtectedDestination("https://app.albukhr.com/wallet.html"), true);
  assert.equal(api.isProtectedDestination("https://test.albukhr.com/contributor.html"), true);
  assert.equal(api.isProtectedDestination("https://app.albukhr.com/whitepaper.html"), false);
  assert.equal(api.isProtectedDestination("https://app.albukhr.com/privacy-policy.html"), false);
  assert.equal(api.isProtectedDestination("https://t.me/albukhrtelegramchannel"), false);
});

test("Page Auth Guard does not redirect to login for Pi Browser mismatch", async () => {
  const pageGuardSource = fs.readFileSync(path.join(__dirname, "../js/core/page-auth-guard.js"), "utf8");
  let redirects = 0;
  const failureEvents = [];
  const document = {
    readyState: "loading",
    documentElement: { dataset: {}, removeAttribute() {} },
    addEventListener() {}
  };
  const error = new Error("PI_BROWSER_REQUIRED");
  error.code = "PI_BROWSER_REQUIRED";
  const window = {
    document,
    location: { href: "https://app.albukhr.com/wallet.html", pathname: "/wallet.html", replace() { redirects += 1; } },
    ALBukhrEnvironment: { isKnown: () => true, getNetwork: () => "mainnet", getName: () => "Mainnet", getKey: () => "mainnet" },
    AlbukhrPiAuth: { ensurePiAuth: async () => { throw error; } },
    dispatchEvent(event) { failureEvents.push(event); },
    CustomEvent: function (name, init) { this.type = name; this.detail = init && init.detail; }
  };
  vm.runInNewContext(pageGuardSource, { window, document, console, String, Object, Error, URL, Boolean, CustomEvent: window.CustomEvent }, { filename: "page-auth-guard.js" });
  const user = await window.AlbukhrPageAuthGuard.protectPage();
  assert.equal(user, null);
  assert.equal(redirects, 0);
  assert.equal(failureEvents.some(event => event.type === "albukhr:auth-guard-failed"), true);
});

test("direct entry to a Pi-authenticated page shows the notice outside Pi Browser", () => {
  const { elements } = buildGuard("Mozilla/5.0 Chrome/131.0", "/investor-dashboard.html");
  assert.equal(elements.has("albukhrPiBrowserRequired"), true);
});

test("direct entry to a public document stays open outside Pi Browser", () => {
  const { elements } = buildGuard("Mozilla/5.0 Chrome/131.0", "/whitepaper.html");
  assert.equal(elements.has("albukhrPiBrowserRequired"), false);
});

test("clicking a protected link is intercepted before navigation", () => {
  const { docListeners, elements } = buildGuard("Mozilla/5.0 Chrome/131.0", "/marketplace.html");
  let prevented = false;
  let stopped = false;
  const anchor = { getAttribute(name) { return name === "href" ? "investor-dashboard.html" : null; } };
  const event = {
    target: { closest(selector) { return selector.startsWith("a[href]") ? anchor : null; } },
    preventDefault() { prevented = true; },
    stopPropagation() { stopped = true; },
    stopImmediatePropagation() {}
  };
  docListeners.click(event);
  assert.equal(prevented, true);
  assert.equal(stopped, true);
  assert.equal(elements.has("albukhrPiBrowserRequired"), true);
});

test("clicking a public document link is not intercepted", () => {
  const { docListeners } = buildGuard("Mozilla/5.0 Chrome/131.0", "/marketplace.html");
  let prevented = false;
  const anchor = { getAttribute(name) { return name === "href" ? "whitepaper.html" : null; } };
  const event = {
    target: { closest(selector) { return selector.startsWith("a[href]") ? anchor : null; } },
    preventDefault() { prevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() {}
  };
  docListeners.click(event);
  assert.equal(prevented, false);
});
