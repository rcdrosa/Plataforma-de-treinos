import assert from "node:assert/strict";
import { createHash, createHmac, randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

const apiUrl = process.env.STAGE3_API_URL;
const anonKey = process.env.STAGE3_ANON_KEY;
const serviceKey = process.env.STAGE3_SERVICE_ROLE_KEY;
const jwtSecret = process.env.STAGE3_JWT_SECRET;
const pepper = process.env.STAGE3_PIN_PEPPER;

if (![apiUrl, anonKey, serviceKey, jwtSecret, pepper].every(Boolean)) {
  throw new Error("Stage 3 local integration environment is incomplete");
}

const admin = createClient(apiUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const suffix = randomUUID().slice(0, 8);
const ids = {
  gymA: randomUUID(), gymB: randomUUID(), ownerA: randomUUID(), ownerB: randomUUID(),
  trainerA: randomUUID(), trainerB: randomUUID(), memberA: randomUUID(), memberA2: randomUUID(),
  memberB: randomUUID(), inactiveA: randomUUID(),
};
const users = {};
const pins = { trainer: "654321", trainerNew: "765432", member: "4817", memberNew: "5928" };
const ownerPassword = `Owner-${randomUUID()}!`;

function derivedPassword(profileId, version, pin) {
  return `Terra!${createHmac("sha256", pepper).update(`${profileId}:${version}:${pin}`).digest("hex")}`;
}

async function createAuthUser(label, password) {
  const email = `${label}-${suffix}@stage3.invalid`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert.ifError(error);
  users[label] = { id: data.user.id, email, password };
  return data.user;
}

async function insertProfile(label, profileId, gymId, role, password, active = true) {
  const user = await createAuthUser(label, password);
  const { error: profileError } = await admin.from("profiles").insert({
    id: profileId, gym_id: gymId, auth_user_id: user.id, role,
    display_name: `${label} fictício`, portal_alias: `${label}-${suffix}`.toLowerCase().replace(/[^a-z0-9-]/g, "-"), active,
  });
  assert.ifError(profileError);
  if (role !== "owner") {
    const { error: credentialError } = await admin.from("pin_credentials").insert({
      profile_id: profileId, auth_email: users[label].email,
    });
    assert.ifError(credentialError);
  }
}

async function signIn(email, password) {
  const client = createClient(apiUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  assert.ifError(error);
  assert.ok(data.session);
  return data.session;
}

async function assertCannotSignIn(email, password) {
  const client = createClient(apiUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  assert.ok(error);
  assert.equal(data.session, null);
}

async function functionCall(name, body, token = anonKey, source = "198.51.100.10", failureStage = "") {
  const response = await fetch(`${apiUrl}/functions/v1/${name}`, {
    method: "POST",
    headers: { apikey: anonKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json", "cf-connecting-ip": source, ...(failureStage ? { "x-terra-test-failure": failureStage } : {}) },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: response.status, data, text };
}

async function selectionFor(profileId, gymId, role, source = "198.51.100.10") {
  const token = randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", "");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const actualOriginHash = createHash("sha256").update(`${pepper}:${source}`).digest("hex");
  assert.ifError((await admin.from("portal_profile_selections").insert({ token_hash: tokenHash, profile_id: profileId, gym_id: gymId, role, origin_hash: actualOriginHash, expires_at: new Date(Date.now() + 300_000).toISOString() })).error);
  return token;
}

async function portalProfiles(gymCode, role, source = "198.51.100.10") {
  return functionCall("portal-profiles", { gymCode, role }, anonKey, source);
}

async function restProfiles(token, query = "select=id,display_name,role,gym_id") {
  const response = await fetch(`${apiUrl}/rest/v1/profiles?${query}`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
  });
  return { status: response.status, data: await response.json() };
}

async function clearAttempts() {
  const { error } = await admin.from("pin_login_attempts").delete().gte("id", 0);
  assert.ifError(error);
}

function assertNoSecrets(result) {
  assert.doesNotMatch(result.text, /service_role|TERRA_PIN|Terra!|"pin"\s*:/i);
}

function expiredJwt(userId, sessionId) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({ aud: "authenticated", role: "authenticated", sub: userId, session_id: sessionId, exp: Math.floor(Date.now() / 1000) - 60 });
  const signature = createHmac("sha256", jwtSecret).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${signature}`;
}

test("Stage 3 Auth, Edge Functions, authorization, rate limits, and session revocation", async () => {
  assert.ifError((await admin.from("portal_lookup_attempts").delete().gte("id", 0)).error);
  assert.ifError((await admin.from("portal_profile_selections").delete().neq("token_hash", "")).error);
  const { error: gymError } = await admin.from("gyms").insert([
    { id: ids.gymA, name: "Academia A fictícia", portal_code: `gym-a-${suffix}` },
    { id: ids.gymB, name: "Academia B fictícia", portal_code: `gym-b-${suffix}` },
  ]);
  assert.ifError(gymError);

  await insertProfile("owner-a", ids.ownerA, ids.gymA, "owner", ownerPassword);
  await insertProfile("owner-b", ids.ownerB, ids.gymB, "owner", ownerPassword);
  await insertProfile("trainer-a", ids.trainerA, ids.gymA, "trainer", derivedPassword(ids.trainerA, 1, pins.trainer));
  await insertProfile("trainer-b", ids.trainerB, ids.gymB, "trainer", derivedPassword(ids.trainerB, 1, pins.trainer));
  await insertProfile("member-a", ids.memberA, ids.gymA, "member", derivedPassword(ids.memberA, 1, pins.member));
  await insertProfile("member-a2", ids.memberA2, ids.gymA, "member", derivedPassword(ids.memberA2, 1, pins.member));
  await insertProfile("member-b", ids.memberB, ids.gymB, "member", derivedPassword(ids.memberB, 1, pins.member));
  await insertProfile("inactive-a", ids.inactiveA, ids.gymA, "member", derivedPassword(ids.inactiveA, 1, pins.member), false);
  const { error: assignmentError } = await admin.from("trainer_assignments").insert({
    gym_id: ids.gymA, member_profile_id: ids.memberA, trainer_profile_id: ids.trainerA, assigned_by: ids.ownerA,
  });
  assert.ifError(assignmentError);

  const ownerA = await signIn(users["owner-a"].email, ownerPassword);
  const ownerB = await signIn(users["owner-b"].email, ownerPassword);

  const publicListing = await portalProfiles(`gym-a-${suffix}`, "member");
  assert.equal(publicListing.status, 200); assert.equal(publicListing.data.profiles.length, 2);
  assert.ok(publicListing.data.profiles.every(item => item.display_name && item.selection_token && !item.profile_id && !item.portal_alias));
  assert.doesNotMatch(publicListing.text, new RegExp(`${ids.memberA}|${ids.memberA2}|member-a-${suffix}`, "i"));
  const unknownListing = await portalProfiles(`unknown-${suffix}`, "member", "198.51.100.11");
  assert.equal(unknownListing.status, 200); assert.deepEqual(unknownListing.data, { profiles: [] });
  for (let index = 0; index < 5; index++) assert.equal((await portalProfiles(`unknown-${suffix}`, "member", "198.51.100.12")).status, 200);
  assert.equal((await portalProfiles(`gym-a-${suffix}`, "member", "198.51.100.12")).status, 429);
  const portalBurst = await Promise.all(Array.from({ length: 10 }, () => portalProfiles(`unknown-${suffix}`, "member", "198.51.100.13")));
  assert.equal(portalBurst.filter(result => result.status === 200).length, 5);
  assert.equal(portalBurst.filter(result => result.status === 429).length, 5);
  const { data: lookupRows } = await admin.from("portal_lookup_attempts").select("origin_hash,matched");
  assert.ok(lookupRows.every(row => /^[a-f0-9]{64}$/.test(row.origin_hash)));

  const memberSelection = await selectionFor(ids.memberA, ids.gymA, "member");
  const trainerSelection = await selectionFor(ids.trainerA, ids.gymA, "trainer");
  const memberLogin = await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: memberSelection, role: "member", pin: pins.member });
  assert.equal(memberLogin.status, 200); assert.ok(memberLogin.data.session); assertNoSecrets(memberLogin);
  const trainerLogin = await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: trainerSelection, role: "trainer", pin: pins.trainer });
  assert.equal(trainerLogin.status, 200); assert.ok(trainerLogin.data.session); assertNoSecrets(trainerLogin);

  for (const invalid of [
    { gymCode: `gym-a-${suffix}`, selectionToken: memberSelection, role: "member", pin: "9999" },
    { gymCode: `gym-a-${suffix}`, selectionToken: randomUUID(), role: "member", pin: pins.member },
    { gymCode: `gym-b-${suffix}`, selectionToken: memberSelection, role: "member", pin: pins.member },
    {},
  ]) {
    const result = await functionCall("pin-login", invalid);
    assert.equal(result.status, 401); assertNoSecrets(result);
  }

  const memberView = await restProfiles(memberLogin.data.session.access_token);
  assert.equal(memberView.status, 200); assert.deepEqual(memberView.data.map(item => item.id), [ids.memberA]);
  const trainerView = await restProfiles(trainerLogin.data.session.access_token);
  assert.equal(trainerView.status, 200);
  assert.deepEqual(new Set(trainerView.data.map(item => item.id)), new Set([ids.trainerA, ids.memberA]));
  const ownerView = await restProfiles(ownerA.access_token);
  assert.equal(ownerView.status, 200); assert.ok(ownerView.data.every(item => item.gym_id === ids.gymA));

  const created = await functionCall("manage-profile", { displayName: "Criado local", alias: `created-${suffix}`, role: "member", pin: "3741" }, ownerA.access_token);
  assert.equal(created.status, 201, created.text); assertNoSecrets(created);
  const edited = await functionCall("manage-profile", { profileId: created.data.profile.id, displayName: "Editado local", alias: `edited-${suffix}` }, ownerA.access_token);
  assert.equal(edited.status, 200); assert.equal(edited.data.profile.display_name, "Editado local");
  const failedEdit = await functionCall("manage-profile", { profileId: created.data.profile.id, displayName: "Não persistir", alias: `rollback-${suffix}` }, ownerA.access_token, "198.51.100.10", "manage_audit");
  assert.equal(failedEdit.status, 500); assertNoSecrets(failedEdit);
  assert.equal((await admin.from("profiles").select("display_name").eq("id", created.data.profile.id).single()).data.display_name, "Editado local");
  const failedCreateAlias = `audit-fail-${suffix}`;
  const failedCreate = await functionCall("manage-profile", { displayName: "Não criar", alias: failedCreateAlias, role: "member", pin: "3741" }, ownerA.access_token, "198.51.100.10", "manage_audit");
  assert.equal(failedCreate.status, 500); assertNoSecrets(failedCreate);
  assert.equal((await admin.from("profiles").select("id", { count: "exact", head: true }).eq("portal_alias", failedCreateAlias)).count, 0);
  const compensationFailure = await functionCall("manage-profile", {
    displayName: "Compensação local", alias: `compensation-${suffix}`, role: "member", pin: "3741",
  }, ownerA.access_token, "198.51.100.10", "manage_delete_user");
  assert.equal(compensationFailure.status, 500); assertNoSecrets(compensationFailure);
  const { data: incident } = await admin.from("auth_compensation_incidents")
    .select("auth_user_id,status").eq("status", "disabled_pending_delete").single();
  assert.ok(incident?.auth_user_id);
  const { data: disabledUser } = await admin.auth.admin.getUserById(incident.auth_user_id);
  assert.ok(disabledUser.user?.banned_until && new Date(disabledUser.user.banned_until) > new Date());
  await admin.auth.admin.updateUserById(incident.auth_user_id, { password: `Known-${suffix}!` });
  await assertCannotSignIn(disabledUser.user.email, `Known-${suffix}!`);
  assert.equal((await admin.from("profiles").select("id", { count: "exact", head: true }).eq("auth_user_id", incident.auth_user_id)).count, 0);
  const doubleFailure = await functionCall("manage-profile", {
    displayName: "Falha dupla", alias: `double-failure-${suffix}`, role: "member", pin: "3741",
  }, ownerA.access_token, "198.51.100.10", "manage_compensation_all");
  assert.equal(doubleFailure.status, 500); assertNoSecrets(doubleFailure);
  const { data: doubleIncident } = await admin.from("auth_compensation_incidents")
    .select("auth_user_id,status").eq("status", "disabled_pending_delete").order("created_at", { ascending: false }).limit(1).single();
  assert.ok(doubleIncident?.auth_user_id);
  const { data: doubleUser } = await admin.auth.admin.getUserById(doubleIncident.auth_user_id);
  assert.ok(doubleUser.user?.banned_until && new Date(doubleUser.user.banned_until) > new Date());
  await admin.auth.admin.updateUserById(doubleIncident.auth_user_id, { password: `Known-double-${suffix}!` });
  await assertCannotSignIn(doubleUser.user.email, `Known-double-${suffix}!`);
  assert.equal((await admin.from("profiles").select("id", { count: "exact", head: true }).eq("auth_user_id", doubleIncident.auth_user_id)).count, 0);
  const activationAlias = `activation-fail-${suffix}`;
  const activationFailure = await functionCall("manage-profile", {
    displayName: "Ativação pendente", alias: activationAlias, role: "member", pin: "3741",
  }, ownerA.access_token, "198.51.100.10", "manage_activation_auth");
  assert.equal(activationFailure.status, 500); assertNoSecrets(activationFailure);
  const { data: pendingProfile } = await admin.from("profiles").select("id,auth_user_id,active").eq("portal_alias", activationAlias).single();
  assert.equal(pendingProfile.active, false);
  const { data: pendingUser } = await admin.auth.admin.getUserById(pendingProfile.auth_user_id);
  await admin.auth.admin.updateUserById(pendingProfile.auth_user_id, { password: `Known-pending-${suffix}!` });
  await assertCannotSignIn(pendingUser.user.email, `Known-pending-${suffix}!`);
  const recoveredProfile = await functionCall("manage-profile", { profileId: pendingProfile.id, recover: true, pin: "3741" }, ownerA.access_token);
  assert.equal(recoveredProfile.status, 200); assertNoSecrets(recoveredProfile);
  assert.equal((await admin.from("profiles").select("active").eq("id", pendingProfile.id).single()).data.active, true);
  const recoveredSelection = await selectionFor(pendingProfile.id, ids.gymA, "member");
  assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: recoveredSelection, role: "member", pin: "3741" })).status, 200);
  assert.equal((await functionCall("manage-profile", { displayName: "Negado", alias: `denied-${suffix}`, role: "member", pin: "3741" }, trainerLogin.data.session.access_token)).status, 403);
  assert.equal((await functionCall("manage-profile", { profileId: ids.memberA, displayName: "Entre academias", alias: `cross-${suffix}` }, ownerB.access_token)).status, 403);

  const ownerRpc = createClient(apiUrl, anonKey, { global: { headers: { Authorization: `Bearer ${ownerA.access_token}` } }, auth: { persistSession: false } });
  const trainerRpc = createClient(apiUrl, anonKey, { global: { headers: { Authorization: `Bearer ${trainerLogin.data.session.access_token}` } }, auth: { persistSession: false } });
  assert.ifError((await ownerRpc.rpc("transfer_member", { requested_member: ids.memberA2, requested_trainer: ids.trainerA })).error);
  assert.ok((await trainerRpc.rpc("transfer_member", { requested_member: ids.memberA2, requested_trainer: ids.trainerA })).error);
  assert.ok((await ownerRpc.rpc("transfer_member", { requested_member: randomUUID(), requested_trainer: ids.trainerA })).error);
  assert.ok((await ownerRpc.rpc("transfer_member", { requested_member: ids.memberB, requested_trainer: ids.trainerA })).error);

  assert.equal((await functionCall("reset-pin", { profileId: ids.trainerA, pin: pins.trainerNew }, trainerLogin.data.session.access_token)).status, 403);
  assert.equal((await functionCall("reset-pin", { profileId: ids.memberA, pin: pins.memberNew }, memberLogin.data.session.access_token)).status, 403);
  assert.equal((await functionCall("reset-pin", { profileId: ids.memberA, pin: pins.memberNew }, ownerB.access_token)).status, 403);
  assert.equal((await functionCall("reset-pin", { profileId: randomUUID(), pin: pins.memberNew }, ownerA.access_token)).status, 403);
  assert.equal((await functionCall("reset-pin", { profileId: ids.memberA, pin: "12" }, ownerA.access_token)).status, 400);

  for (const stage of ["before_auth", "pin_credentials", "credential_version", "after_auth", "revoke_sessions", "audit"]) {
    const resetId = randomUUID();
    await insertProfile(`reset-${stage}`, resetId, ids.gymA, "member", derivedPassword(resetId, 1, pins.member));
    const selection = await selectionFor(resetId, ids.gymA, "member");
    const initial = await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: selection, role: "member", pin: pins.member });
    assert.equal(initial.status, 200);
    const failed = await functionCall("reset-pin", { profileId: resetId, pin: pins.memberNew }, ownerA.access_token, "198.51.100.10", stage);
    assert.equal(failed.status, 500); assertNoSecrets(failed);
    const { data: credentialState } = await admin.from("pin_credentials").select("credential_version,reset_state").eq("profile_id", resetId).single();
    if (["before_auth", "pin_credentials", "credential_version"].includes(stage)) {
      assert.equal(credentialState.credential_version, 1); assert.equal(credentialState.reset_state, "active");
      assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: selection, role: "member", pin: pins.member })).status, 200);
    } else {
      assert.equal(credentialState.credential_version, 1); assert.equal(credentialState.reset_state, "recovery_required");
      assert.deepEqual((await restProfiles(initial.data.session.access_token)).data, []);
      assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: selection, role: "member", pin: pins.member })).status, 401);
      assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: selection, role: "member", pin: pins.memberNew })).status, 401);
      const recovered = await functionCall("reset-pin", { profileId: resetId, pin: pins.memberNew }, ownerA.access_token);
      assert.equal(recovered.status, 200); assertNoSecrets(recovered);
      const recoverySelection = await selectionFor(resetId, ids.gymA, "member");
      assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: recoverySelection, role: "member", pin: pins.memberNew })).status, 200);
    }
  }

  const concurrentId = randomUUID();
  await insertProfile("reset-concurrent", concurrentId, ids.gymA, "member", derivedPassword(concurrentId, 1, pins.member));
  const concurrentSelection = await selectionFor(concurrentId, ids.gymA, "member");
  const concurrentOldSession = await functionCall("pin-login", {
    gymCode: `gym-a-${suffix}`, selectionToken: concurrentSelection, role: "member", pin: pins.member,
  });
  assert.equal(concurrentOldSession.status, 200);
  const firstReset = functionCall("reset-pin", { profileId: concurrentId, pin: pins.memberNew }, ownerA.access_token, "198.51.100.10", "concurrent_delay");
  for (let index = 0; index < 40; index++) {
    const pending = await admin.from("pin_credentials").select("reset_state").eq("profile_id", concurrentId).single();
    if (pending.data?.reset_state === "pending") break;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  assert.equal((await admin.from("pin_credentials").select("reset_state").eq("profile_id", concurrentId).single()).data?.reset_state, "pending");
  const secondReset = functionCall("reset-pin", { profileId: concurrentId, pin: "6041" }, ownerA.access_token);
  const concurrentResults = await Promise.all([firstReset, secondReset]);
  assert.deepEqual(concurrentResults.map(result => result.status).sort(), [200, 409]);
  const concurrentState = await admin.from("pin_credentials").select("credential_version,reset_state").eq("profile_id", concurrentId).single();
  assert.deepEqual(concurrentState.data, { credential_version: 2, reset_state: "active" });
  const winnerToken = await selectionFor(concurrentId, ids.gymA, "member");
  assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: winnerToken, role: "member", pin: pins.memberNew })).status, 200);
  const loserToken = await selectionFor(concurrentId, ids.gymA, "member");
  assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: loserToken, role: "member", pin: "6041" })).status, 401);
  assert.deepEqual((await restProfiles(concurrentOldSession.data.session.access_token)).data, []);
  const concurrentRefresh = await fetch(`${apiUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: concurrentOldSession.data.session.refresh_token }),
  });
  assert.ok(concurrentRefresh.status >= 400);

  const staleId = randomUUID();
  await insertProfile("reset-stale", staleId, ids.gymA, "member", derivedPassword(staleId, 1, pins.member));
  const staleOperation = randomUUID();
  assert.ifError((await admin.rpc("prepare_pin_reset", {
    requested_profile: staleId, actor_auth_user: users["owner-a"].id,
    requested_operation: staleOperation, requested_failure: null,
  })).error);
  assert.ifError((await admin.from("pin_reset_operations").update({
    created_at: new Date(Date.now() - 11 * 60_000).toISOString(),
  }).eq("id", staleOperation)).error);
  const staleRecovery = await functionCall("reset-pin", { profileId: staleId, pin: pins.memberNew }, ownerA.access_token);
  assert.equal(staleRecovery.status, 200); assertNoSecrets(staleRecovery);
  const staleState = await admin.from("pin_credentials").select("credential_version,reset_state").eq("profile_id", staleId).single();
  assert.deepEqual(staleState.data, { credential_version: 2, reset_state: "active" });
  const staleSelection = await selectionFor(staleId, ids.gymA, "member");
  assert.equal((await functionCall("pin-login", {
    gymCode: `gym-a-${suffix}`, selectionToken: staleSelection, role: "member", pin: pins.memberNew,
  })).status, 200);

  const replayId = randomUUID();
  await insertProfile("selection-replay", replayId, ids.gymA, "member", derivedPassword(replayId, 1, pins.member));
  const boundedToken = await selectionFor(replayId, ids.gymA, "member");
  for (let index = 0; index < 3; index++) {
    assert.equal((await functionCall("pin-login", {
      gymCode: `gym-a-${suffix}`, selectionToken: boundedToken, role: "member", pin: "9999",
    })).status, 401);
  }
  assert.equal((await functionCall("pin-login", {
    gymCode: `gym-a-${suffix}`, selectionToken: boundedToken, role: "member", pin: pins.member,
  })).status, 401);
  const freshReplayToken = await selectionFor(replayId, ids.gymA, "member");
  assert.equal((await functionCall("pin-login", {
    gymCode: `gym-a-${suffix}`, selectionToken: freshReplayToken, role: "member", pin: pins.member,
  })).status, 200);

  const oldSession = memberLogin.data.session;
  const reset = await functionCall("reset-pin", { profileId: ids.memberA, pin: pins.memberNew }, ownerA.access_token);
  assert.equal(reset.status, 200); assertNoSecrets(reset);
  const refreshOld = await fetch(`${apiUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: oldSession.refresh_token }),
  });
  assert.ok(refreshOld.status >= 400);
  const oldAccess = await restProfiles(oldSession.access_token);
  assert.equal(oldAccess.status, 200); assert.deepEqual(oldAccess.data, []);
  assert.equal((await functionCall("manage-profile", { displayName: "Revogado", alias: `revoked-${suffix}` }, oldSession.access_token)).status, 401);
  const postResetSelection = await selectionFor(ids.memberA, ids.gymA, "member");
  assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: postResetSelection, role: "member", pin: pins.member })).status, 401);
  const newLogin = await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: postResetSelection, role: "member", pin: pins.memberNew });
  assert.equal(newLogin.status, 200);

  await clearAttempts();
  for (let index = 0; index < 5; index++) {
    const pairSelection = await selectionFor(ids.memberA2, ids.gymA, "member", "198.51.100.20");
    assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: pairSelection, role: "member", pin: "9999" }, anonKey, "198.51.100.20")).status, 401);
  }
  const blockedPairSelection = await selectionFor(ids.memberA2, ids.gymA, "member", "198.51.100.20");
  assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: blockedPairSelection, role: "member", pin: "9999" }, anonKey, "198.51.100.20")).status, 429);
  assert.ifError((await admin.from("pin_login_attempts").update({ attempted_at: new Date(Date.now() - 16 * 60_000).toISOString() }).eq("profile_id", ids.memberA2)).error);
  const refreshedPairSelection = await selectionFor(ids.memberA2, ids.gymA, "member", "198.51.100.20");
  assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: refreshedPairSelection, role: "member", pin: pins.member }, anonKey, "198.51.100.20")).status, 200);

  await clearAttempts();
  const pairBurstTokens = await Promise.all(Array.from({ length: 8 }, () => selectionFor(ids.memberA2, ids.gymA, "member", "198.51.100.21")));
  const pairBurst = await Promise.all(pairBurstTokens.map(token => functionCall(
    "pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: token, role: "member", pin: "9999" }, anonKey, "198.51.100.21",
  )));
  assert.equal(pairBurst.filter(result => result.status === 401).length, 5);
  assert.equal(pairBurst.filter(result => result.status === 429).length, 3);

  await clearAttempts();
  for (let index = 0; index < 10; index++) {
    const source = `198.51.100.${30 + index}`; const token = await selectionFor(ids.memberA2, ids.gymA, "member", source);
    assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: token, role: "member", pin: "9999" }, anonKey, source)).status, 401);
  }
  const profileBlockedToken = await selectionFor(ids.memberA2, ids.gymA, "member", "198.51.100.50");
  assert.equal((await functionCall("pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: profileBlockedToken, role: "member", pin: "9999" }, anonKey, "198.51.100.50")).status, 429);

  await clearAttempts();
  const profileBurstInputs = await Promise.all(Array.from({ length: 12 }, async (_, index) => {
    const source = `198.51.101.${index + 1}`;
    return { source, token: await selectionFor(ids.memberA2, ids.gymA, "member", source) };
  }));
  const profileBurst = await Promise.all(profileBurstInputs.map(({ source, token }) => functionCall(
    "pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: token, role: "member", pin: "9999" }, anonKey, source,
  )));
  assert.equal(profileBurst.filter(result => result.status === 401).length, 10);
  assert.equal(profileBurst.filter(result => result.status === 429).length, 2);

  await clearAttempts();
  const rateProfiles = [];
  for (let index = 0; index < 25; index++) {
    const id = randomUUID(); rateProfiles.push(id);
    await insertProfile(`rate-${index}`, id, ids.gymA, "member", derivedPassword(id, 1, pins.member));
  }
  const originBurstTokens = await Promise.all(rateProfiles.map(profileId => selectionFor(profileId, ids.gymA, "member", "198.51.100.60")));
  const originBurst = await Promise.all(originBurstTokens.map(token => functionCall(
    "pin-login", { gymCode: `gym-a-${suffix}`, selectionToken: token, role: "member", pin: "9999" }, anonKey, "198.51.100.60",
  )));
  assert.equal(originBurst.filter(result => result.status === 401).length, 20);
  assert.equal(originBurst.filter(result => result.status === 429).length, 5);
  const { data: attemptRows, error: attemptError } = await admin.from("pin_login_attempts").select("origin_hash,succeeded");
  assert.ifError(attemptError); assert.ok(attemptRows.every(row => /^[a-f0-9]{64}$/.test(row.origin_hash)));

  const logoutSession = newLogin.data.session;
  const logoutClient = createClient(apiUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  assert.ifError((await logoutClient.auth.setSession({ access_token: logoutSession.access_token, refresh_token: logoutSession.refresh_token })).error);
  assert.ifError((await logoutClient.auth.signOut({ scope: "global" })).error);
  assert.deepEqual((await restProfiles(logoutSession.access_token)).data, []);
  const expired = expiredJwt(users["member-a"].id, randomUUID());
  assert.ok((await restProfiles(expired)).status >= 400);

  const { data: audits, error: auditError } = await admin.from("audit_events").select("actor_profile_id,event_type,target_profile_id,details");
  assert.ifError(auditError);
  assert.ok(audits.some(event => event.event_type === "profile_created" && event.actor_profile_id === ids.ownerA));
  assert.ok(audits.some(event => event.event_type === "profile_updated" && event.actor_profile_id === ids.ownerA));
  assert.ok(audits.some(event => event.event_type === "member_transferred" && event.actor_profile_id === ids.ownerA));
  assert.ok(audits.some(event => event.event_type === "pin_reset" && event.actor_profile_id === ids.ownerA));
  assert.ok(audits.every(event => !/["']?(pin|password|secret|token)["']?\s*:/i.test(JSON.stringify(event.details))));
  const ownerAuditResponse = await fetch(`${apiUrl}/rest/v1/audit_events?select=event_type,actor_profile_id,gym_id`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${ownerA.access_token}` },
  });
  assert.equal(ownerAuditResponse.status, 200);
  assert.ok((await ownerAuditResponse.json()).every(event => event.gym_id === ids.gymA));
});
