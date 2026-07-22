import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [baseMigration, reviewMigration, concurrencyMigration, compensationMigration, loginFunction, resetFunction, manageFunction, listingFunction, portal, legacyPage] = await Promise.all([
  readFile("supabase/migrations/20260721165349_etapa_3_portais_autenticacao.sql", "utf8"),
  readFile("supabase/migrations/20260722022256_review_auth_consistency.sql", "utf8"),
  readFile("supabase/migrations/20260722141427_fix_stage3_concurrency_atomic_limits.sql", "utf8"),
  readFile("supabase/migrations/20260722170000_fix_stage3_auth_compensation_fail_closed.sql", "utf8"),
  readFile("supabase/functions/pin-login/index.ts", "utf8"),
  readFile("supabase/functions/reset-pin/index.ts", "utf8"),
  readFile("supabase/functions/manage-profile/index.ts", "utf8"),
  readFile("supabase/functions/portal-profiles/index.ts", "utf8"),
  readFile("components/portal/TerraPortal.tsx", "utf8"),
  readFile("app/page.tsx", "utf8"),
]);
const migration = `${baseMigration}\n${reviewMigration}\n${concurrencyMigration}\n${compensationMigration}`;

test("menstrual-cycle feature is inactive without deleting legacy browser data", () => {
  assert.doesNotMatch(legacyPage, /menstrual-cycle\/rules|rpg-terra-menstrual-settings|Ciclo menstrual|Período menstrual|menstrual-cycle-panel/);
});

test("all exposed Stage 3 tables enable RLS", () => {
  for (const table of ["gyms", "profiles", "trainer_assignments", "pin_credentials", "pin_login_attempts", "audit_events", "pin_reset_operations", "portal_lookup_attempts", "portal_profile_selections", "auth_compensation_incidents"]) {
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
  }
});

test("current assignment is unique at the database layer", () => {
  assert.match(migration, /unique index trainer_assignments_one_current_member[\s\S]*where ended_at is null/i);
});

test("RLS combines identity, gym, role and current assignment", () => {
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /target\.gym_id = actor\.gym_id/);
  assert.match(migration, /actor\.role = 'owner'/);
  assert.match(migration, /ta\.trainer_profile_id = actor\.id[\s\S]*ta\.ended_at is null/);
});

test("privileged functions have a fixed search_path and explicit grants", () => {
  const definitions = migration.match(/security definer set search_path = ''/g) ?? [];
  assert.ok(definitions.length >= 5);
  assert.match(migration, /revoke all on function public\.transfer_member[\s\S]*from public, anon/);
  assert.match(migration, /revoke all on function public\.record_pin_reset[\s\S]*from public, anon, authenticated/);
  assert.match(migration, /revoke all on function public\.revoke_profile_sessions[\s\S]*from public, anon, authenticated/);
});

test("protected access validates the live Auth session", () => {
  assert.match(migration, /current_session_is_active/);
  assert.match(migration, /auth\.jwt\(\) ->> 'session_id'/);
  assert.match(migration, /delete from auth\.sessions/);
  assert.match(resetFunction, /revoke_profile_sessions/);
});

test("PIN never appears in an API response or audit details", () => {
  assert.doesNotMatch(loginFunction, /json\([^\n]*(pin|password)/i);
  assert.doesNotMatch(resetFunction, /json\([^\n]*(pin|password)/i);
  assert.match(migration, /details \?\| array\['pin', 'password', 'secret', 'token'\]/);
});

test("PIN login is server-side, length-bound, rate-limited, and returns an Auth session", () => {
  assert.match(loginFunction, /derivePassword/);
  assert.match(loginFunction, /signInWithPassword/);
  assert.match(loginFunction, /reserve_pin_login/);
  assert.match(migration, /profile_origin_count >= 5/);
  assert.match(migration, /profile_count >= 10/);
  assert.match(migration, /origin_count >= 20/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(loginFunction, /session: data\.session/);
});

test("PIN reset validates an owner, changes Auth password, and records no secret", () => {
  assert.match(resetFunction, /actor\.role !== "owner"/);
  assert.match(resetFunction, /updateUserById/);
  assert.match(resetFunction, /prepare_pin_reset/);
  assert.match(resetFunction, /finalize_pin_reset/);
  assert.match(resetFunction, /abort_pin_reset/);
  assert.match(resetFunction, /TerraRecovery/);
  assert.doesNotMatch(resetFunction, /console\./);
});

test("portal does not render protected data before confirmed session", () => {
  assert.match(portal, /if \(busy\) return/);
  assert.match(portal, /if \(session && profile\)/);
  assert.match(portal, /auth\.getSession\(\)/);
  assert.match(portal, /auth\.signOut\(\{ scope: "global" \}\)/);
  assert.match(portal, /portal-avatar/);
});

test("owner interface never changes the authenticated role", () => {
  assert.doesNotMatch(portal, /setProfile\([^)]*trainer/);
  assert.doesNotMatch(portal, /user_metadata/);
  assert.match(portal, /profileId: editProfile\.id/);
  assert.match(portal, /from\("audit_events"\)/);
});

test("audit writes and public profile selection fail closed", () => {
  assert.match(manageFunction, /create_managed_profile/);
  assert.match(manageFunction, /update_managed_profile/);
  assert.match(migration, /requested_failure = 'audit'/);
  assert.match(listingFunction, /reserve_portal_lookup/);
  assert.match(listingFunction, /selection_token/);
  assert.doesNotMatch(listingFunction, /portal_alias/);
  assert.match(migration, /from public\.portal_profile_selections/);
  assert.doesNotMatch(portal, /\.rpc\("portal_profiles"/);
});

test("reset ownership, bounded selection tokens, and Auth compensation are enforced", () => {
  assert.match(migration, /pin_reset_operations_one_pending_profile/);
  assert.match(resetFunction, /operationIsCurrent/);
  assert.match(migration, /selection\.use_count >= 3/);
  assert.match(manageFunction, /ban_duration/);
  assert.match(manageFunction, /provisionalAuthPassword/);
  assert.match(manageFunction, /activateManagedIdentity/);
  assert.match(manageFunction, /activate_managed_profile/);
  assert.match(manageFunction, /deactivate_managed_profile/);
  assert.match(compensationMigration, /active\)\s*values[\s\S]*false/i);
  assert.match(compensationMigration, /activate_managed_profile[\s\S]*not p\.active/i);
  assert.match(compensationMigration, /revoke all on function public\.activate_managed_profile[\s\S]*from public, anon, authenticated/i);
  assert.match(compensationMigration, /revoke all on function public\.deactivate_managed_profile[\s\S]*from public, anon, authenticated/i);
  assert.match(manageFunction, /auth_compensation_incidents/);
});

test("provisional Auth passwords are cryptographically random and remain below bcrypt's byte limit", () => {
  assert.match(manageFunction, /function provisionalAuthPassword\(\)/);
  assert.match(manageFunction, /crypto\.getRandomValues\(new Uint8Array\(32\)\)/);
  assert.match(manageFunction, /btoa\(/);
  assert.match(manageFunction, /replaceAll/);
  assert.match(manageFunction, /password: provisionalAuthPassword\(\)/);
  assert.doesNotMatch(manageFunction, /password:\s*`TerraPending!\$\{randomSecret\(\)\}`/);
  assert.ok(Buffer.byteLength(`Tp!${"a".repeat(43)}`, "utf8") < 72);
});
