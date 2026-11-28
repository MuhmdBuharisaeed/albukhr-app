"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("migration is Mainnet-only and revokes the old browser submission route", () => {
  const sql = read("supabase/migrations/20261128223800_external_owner_auth_binding_mainnet_v1.sql");
  assert.doesNotMatch(sql, /'testnet'/i);
  assert.match(sql, /network text NOT NULL DEFAULT 'mainnet' CHECK \(network = 'mainnet'\)/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.gateway_submit_my_external_funding_plan\(text, uuid, text\)[\s\S]*?FROM PUBLIC, anon, authenticated, service_role/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION albukhr_security\.submit_external_project_funding_plan_owner_trusted[\s\S]*?TO service_role/i);
});

test("Owner auth tables are isolated and append-only events have a mutation guard", () => {
  const sql = read("supabase/migrations/20261128223800_external_owner_auth_binding_mainnet_v1.sql");
  assert.equal((sql.match(/ENABLE ROW LEVEL SECURITY/g) || []).length, 3);
  assert.equal((sql.match(/FORCE ROW LEVEL SECURITY/g) || []).length, 3);
  assert.match(sql, /REVOKE ALL ON TABLE albukhr_security\.external_owner_auth_binding_events FROM PUBLIC, anon, authenticated, service_role/i);
  assert.match(sql, /BEFORE UPDATE OR DELETE ON albukhr_security\.external_owner_auth_binding_events/i);
  assert.match(sql, /WHERE status = 'active'/i);
  assert.match(sql, /status IN \('suspended', 'revoked'\)/i);
  assert.equal((sql.match(/FROM auth\.sessions s/g) || []).length, 4);
});

test("submission validates the latest Due Diligence and Risk versions", () => {
  const sql = read("supabase/migrations/20261128223800_external_owner_auth_binding_mainnet_v1.sql");
  assert.match(sql, /FROM albukhr_security\.external_project_due_diligence_cases d[\s\S]*?ORDER BY d\.version_number DESC, d\.created_at DESC[\s\S]*?LIMIT 1/i);
  assert.match(sql, /v_dd\.status <> 'ready' OR v_dd\.overall_state <> 'verified'/i);
  assert.match(sql, /FROM albukhr_security\.external_project_risk_profiles r[\s\S]*?ORDER BY r\.version_number DESC, r\.created_at DESC[\s\S]*?LIMIT 1/i);
  assert.match(sql, /v_risk\.status <> 'ready' OR v_risk\.assessment_state <> 'verified'/i);
});

test("browser Owner Auth does not persist credentials or directly call database RPCs", () => {
  const js = read("app/js/external-owner-auth.js");
  assert.doesNotMatch(js, /localStorage|sessionStorage|createClient\s*\(/i);
  assert.doesNotMatch(js, /\.rpc\s*\(/i);
  assert.match(js, /signInWithOtp/);
  assert.match(js, /mfa\.enroll/);
  assert.match(js, /mfa\.challenge/);
  assert.match(js, /mfa\.verify/);
});

test("API verifies Supabase Auth user and AAL2 itself, without logging tokens", () => {
  const gateway = read("api/src/external-project-funding-gateway.js");
  assert.match(gateway, /supabase\.auth\.getUser\(token\)/);
  assert.match(gateway, /supabase\.auth\.getClaims\(token\)/);
  assert.match(gateway, /p_auth_session_id: owner\.auth_session_id/);
  assert.match(gateway, /supabase\.auth\.mfa\.getAuthenticatorAssuranceLevel\(token\)/);
  assert.match(gateway, /extractFreshTotpVerification/);
  assert.match(gateway, /ALBUKHR_EXTERNAL_OWNER_STEP_UP_MAX_AGE_SECONDS/);
  assert.doesNotMatch(gateway, /console\.(?:log|warn|error)\([^\n]*(?:token|supabase_access_token|challenge_token)/i);
  assert.match(gateway, /createHash\("sha256"\)/);
  assert.match(gateway, /randomBytes\(32\)/);
});

test("funding submit remains disabled until server-confirmed Owner step-up state", () => {
  const front = read("app/js/external-project-funding.js");
  const html = read("app/external-project-funding.html");
  assert.match(html, /id="submit"[^>]*disabled/i);
  assert.match(front, /ownerAuthReady\(\)/);
  assert.match(front, /ownerAuth\.submitFundingPlan\(\)/);
  assert.match(front, /albukhr:external-owner-auth-state/);
});
