import assert from "node:assert/strict";
import { createHash, createHmac, randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

const apiUrl = process.env.STAGE3_API_URL;
const anonKey = process.env.STAGE3_ANON_KEY;
const serviceKey = process.env.STAGE3_SERVICE_ROLE_KEY;
const fixturePepper = process.env.STAGE3_PIN_PEPPER;
if (![apiUrl, anonKey, serviceKey, fixturePepper].every(Boolean)) throw new Error("Missing local integration environment");

test("pin-login fails closed when TERRA_PIN_PEPPER is absent", async () => {
  const admin = createClient(apiUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const gymId = randomUUID();
  const profileId = randomUUID();
  const pin = "4186";
  const password = `Terra!${createHmac("sha256", fixturePepper).update(`${profileId}:1:${pin}`).digest("hex")}`;
  const email = `${profileId}@missing-config.stage3.invalid`;
  const { data: created, error: userError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert.ifError(userError);
  assert.ifError((await admin.from("gyms").insert({ id: gymId, name: "Missing config fixture", portal_code: `missing-${profileId.slice(0, 8)}` })).error);
  assert.ifError((await admin.from("profiles").insert({ id: profileId, gym_id: gymId, auth_user_id: created.user.id, role: "member", display_name: "Missing config", portal_alias: `missing-${profileId.slice(0, 8)}` })).error);
  assert.ifError((await admin.from("pin_credentials").insert({ profile_id: profileId, auth_email: email })).error);
  const selectionToken = randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", "");
  const source = "198.51.100.90";
  assert.ifError((await admin.from("portal_profile_selections").insert({
    token_hash: createHash("sha256").update(selectionToken).digest("hex"), profile_id: profileId, gym_id: gymId, role: "member",
    origin_hash: createHash("sha256").update(`:${source}`).digest("hex"), expires_at: new Date(Date.now() + 300_000).toISOString(),
  })).error);

  const response = await fetch(`${apiUrl}/functions/v1/pin-login`, {
    method: "POST",
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, "Content-Type": "application/json", "cf-connecting-ip": source },
    body: JSON.stringify({ gymCode: `missing-${profileId.slice(0, 8)}`, selectionToken, role: "member", pin }),
  });
  const body = await response.text();
  assert.equal(response.status, 401);
  assert.doesNotMatch(body, /service_role|TERRA_PIN|Terra!|"pin"\s*:/i);
});
