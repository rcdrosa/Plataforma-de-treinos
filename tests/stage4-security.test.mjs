import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [migration, operations, bootstrap, listing, portal] = await Promise.all([
  readFile("supabase/migrations/20260722170635_stage4_practitioners_attendance.sql", "utf8"),
  readFile("supabase/functions/stage4-operations/index.ts", "utf8"),
  readFile("supabase/functions/stage4-bootstrap/index.ts", "utf8"),
  readFile("supabase/functions/portal-profiles/index.ts", "utf8"),
  readFile("components/portal/TerraPortal.tsx", "utf8"),
]);

test("Stage 4 tables are RLS-protected and browser clients cannot mutate them", () => {
  for (const table of ["avatar_catalog", "practitioner_details", "profile_access_state", "attendance_records"]) {
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
  }
  assert.match(migration, /revoke all on public\.avatar_catalog, public\.practitioner_details, public\.profile_access_state, public\.attendance_records from public, anon, authenticated/i);
});

test("PIN first-access state is database-backed for both managed roles", () => {
  assert.match(migration, /create table public\.profile_access_state/i);
  assert.match(migration, /after insert on public\.profiles/i);
  assert.match(migration, /if new\.role in \('member', 'trainer'\)/i);
  assert.match(operations, /mark_initial_pin_changed/);
  assert.match(portal, /pinChangeRequired/);
});

test("attendance is server-only, role-bound, auditable, and duplicate-safe", () => {
  assert.match(migration, /attendance_one_standard_per_day/i);
  assert.match(migration, /duplicate_requires_reason/i);
  assert.match(migration, /record_training_completion/i);
  assert.match(migration, /grant execute on function public\.record_training_completion[\s\S]*to service_role/i);
  assert.doesNotMatch(operations, /action === "record_training_completion"/);
  assert.match(migration, /attendance_recorded/);
  assert.match(migration, /attendance_corrected/);
  assert.match(operations, /actor\.role === "owner" \? "owner" : "trainer"/);
});

test("inactive and quarantine profiles lose normal access while history remains", () => {
  assert.match(migration, /operational_status public\.practitioner_status/i);
  assert.match(migration, /update public\.profiles set active = \(requested_status = 'active'\)/i);
  assert.match(migration, /revoke_profile_sessions/);
  assert.match(migration, /actor\.role = 'owner'\s+or \(target\.active/i);
});

test("the bootstrap keeps the configured Master server-side and never returns credentials", () => {
  assert.match(bootstrap, /Deno\.env\.get\("MASTER_AUTH_USER_ID"\)/);
  assert.match(bootstrap, /auth\.user\.id !== configuredMaster/);
  assert.match(bootstrap, /derivePassword/);
  assert.match(bootstrap, /crypto\.getRandomValues/);
  assert.doesNotMatch(bootstrap, /console\./);
  assert.doesNotMatch(bootstrap, /json\([^\n]*(pin|password|email|configuredMaster)/i);
});

test("profile selection exposes only presentation metadata and opaque tokens", () => {
  assert.match(listing, /selection_token/);
  assert.match(listing, /avatar_path/);
  assert.match(listing, /class_name/);
  assert.doesNotMatch(listing, /auth_email/);
  assert.doesNotMatch(listing, /portal_alias/);
});
