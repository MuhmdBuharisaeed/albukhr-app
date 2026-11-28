"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseStepUpMaxAge,
  isValidActiveAuthClaims,
  extractFreshTotpVerification,
  isVerifiedEmailUser,
  isValidChallengeToken
} = require("../api/src/external-owner-auth-policy");

test("step-up max age requires an explicit bounded policy value", () => {
  assert.equal(parseStepUpMaxAge(undefined), null);
  assert.equal(parseStepUpMaxAge(""), null);
  assert.equal(parseStepUpMaxAge("59"), null);
  assert.equal(parseStepUpMaxAge("60"), 60);
  assert.equal(parseStepUpMaxAge("600"), 600);
  assert.equal(parseStepUpMaxAge("900"), 900);
  assert.equal(parseStepUpMaxAge("901"), null);
  assert.equal(parseStepUpMaxAge("10m"), null);
});

test("fresh AAL2 TOTP method returns the server-verifiable timestamp", () => {
  const now = Date.UTC(2026, 10, 28, 20, 0, 0);
  const assurance = {
    currentLevel: "aal2",
    currentAuthenticationMethods: [
      { method: "email", timestamp: now / 1000 - 100 },
      { method: "totp", timestamp: now / 1000 - 45 }
    ]
  };
  const result = extractFreshTotpVerification(assurance, now, 600);
  assert.equal(result.method, "totp");
  assert.equal(result.ageSeconds, 45);
  assert.equal(Date.parse(result.verifiedAt), (now / 1000 - 45) * 1000);
});

test("AAL1, stale, future and timestamp-less TOTP proofs are rejected", () => {
  const now = Date.UTC(2026, 10, 28, 20, 0, 0);
  assert.equal(extractFreshTotpVerification({ currentLevel: "aal1", currentAuthenticationMethods: [] }, now, 600), null);
  assert.equal(extractFreshTotpVerification({ currentLevel: "aal2", currentAuthenticationMethods: [{ method: "totp", timestamp: now / 1000 - 601 }] }, now, 600), null);
  assert.equal(extractFreshTotpVerification({ currentLevel: "aal2", currentAuthenticationMethods: [{ method: "totp", timestamp: now / 1000 + 31 }] }, now, 600), null);
  assert.equal(extractFreshTotpVerification({ currentLevel: "aal2", currentAuthenticationMethods: [{ method: "totp" }] }, now, 600), null);
  assert.equal(extractFreshTotpVerification({ currentLevel: "aal2", currentAuthenticationMethods: [{ method: "otp", timestamp: now / 1000 }] }, now, 600), null);
});

test("millisecond timestamps are normalized safely", () => {
  const now = Date.UTC(2026, 10, 28, 20, 0, 0);
  const result = extractFreshTotpVerification({
    currentLevel: "aal2",
    currentAuthenticationMethods: [{ method: "totp", timestamp: now - 10000 }]
  }, now, 60);
  assert.equal(result.ageSeconds, 10);
});

test("only confirmed non-anonymous Auth users qualify", () => {
  assert.equal(isVerifiedEmailUser({ id: "u1", email_confirmed_at: "2026-01-01T00:00:00Z" }), true);
  assert.equal(isVerifiedEmailUser({ id: "u1", confirmed_at: "2026-01-01T00:00:00Z" }), true);
  assert.equal(isVerifiedEmailUser({ id: "u1", email_confirmed_at: null }), false);
  assert.equal(isVerifiedEmailUser({ id: "u1", email_confirmed_at: "2026-01-01", is_anonymous: true }), false);
  assert.equal(isVerifiedEmailUser(null), false);
});

test("active Supabase Auth claims must match the verified user and live Mainnet session", () => {
  const now = 1795896000;
  const claims = {
    sub: "11111111-1111-4111-8111-111111111111",
    session_id: "22222222-2222-4222-8222-222222222222",
    role: "authenticated",
    aud: "authenticated",
    iss: "https://ribpntyqdleytsyktdfb.supabase.co/auth/v1",
    exp: now + 600,
    iat: now - 10,
    is_anonymous: false
  };
  assert.equal(isValidActiveAuthClaims(claims, claims.sub, claims.iss, now), true);
  assert.equal(isValidActiveAuthClaims({ ...claims, sub: "33333333-3333-4333-8333-333333333333" }, claims.sub, claims.iss, now), false);
  assert.equal(isValidActiveAuthClaims({ ...claims, session_id: "not-a-session" }, claims.sub, claims.iss, now), false);
  assert.equal(isValidActiveAuthClaims({ ...claims, exp: now - 1 }, claims.sub, claims.iss, now), false);
  assert.equal(isValidActiveAuthClaims({ ...claims, role: "service_role" }, claims.sub, claims.iss, now), false);
  assert.equal(isValidActiveAuthClaims({ ...claims, is_anonymous: true }, claims.sub, claims.iss, now), false);
});

test("binding challenge token must be 32 random bytes encoded as lowercase hex", () => {
  assert.equal(isValidChallengeToken("a".repeat(64)), true);
  assert.equal(isValidChallengeToken("A".repeat(64)), false);
  assert.equal(isValidChallengeToken("b".repeat(63)), false);
  assert.equal(isValidChallengeToken("z".repeat(64)), false);
});
