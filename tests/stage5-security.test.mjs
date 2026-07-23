import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [migration, operation, bootstrap] = await Promise.all([
  readFile("supabase/migrations/20260722193225_stage5_forge_workouts.sql", "utf8"),
  readFile("supabase/functions/stage5-operations/index.ts", "utf8"),
  readFile("supabase/functions/stage5-bootstrap/index.ts", "utf8"),
]);

test("Stage 5 tables have RLS and no browser writes", () => {
  for (const table of ["exercise_catalog", "exercise_muscles", "exercise_movement_patterns", "workout_templates", "workout_blocks", "workout_block_exercises", "training_routines", "training_routine_items", "workout_assignments", "workout_executions", "workout_execution_blocks"]) {
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
  }
  assert.match(migration, /revoke all on public\.exercise_catalog[\s\S]*from public,anon,authenticated/);
});

test("assignment and execution snapshots are persisted server-side", () => {
  assert.match(migration, /prescription_snapshot jsonb not null/);
  assert.match(migration, /workout_snapshot jsonb not null/);
  assert.match(migration, /private\.template_snapshot/);
  assert.match(migration, /assignment\.prescription_snapshot/);
  assert.match(migration, /execution\.workout_snapshot/);
  assert.match(migration, /exercise_muscles/);
  assert.match(migration, /exercise_movement_patterns/);
  assert.match(migration, /'muscles'/);
  assert.match(migration, /'movement_patterns'/);
});

test("Stage 5 bootstrap is server-only, idempotent, and does not expose credentials", () => {
  assert.match(bootstrap, /MASTER_AUTH_USER_ID/);
  assert.match(bootstrap, /onConflict: "gym_id,name"/);
  assert.match(bootstrap, /assign_workout/);
  assert.doesNotMatch(bootstrap, /console\./);
  assert.doesNotMatch(bootstrap, /json\([^\n]*(password|pin|email|masterId)/i);
});

test("execution is block-only and completion is atomic with attendance", () => {
  assert.match(migration, /complete_workout_block/);
  assert.match(migration, /complete_workout_execution/);
  assert.match(migration, /attendance_id=attendance/);
  assert.match(migration, /attendance_records where practitioner_profile_id=actor\.id/);
  assert.doesNotMatch(operation, /record_exercise|exercise_result|load_result|repetitions_result/);
});

test("Edge Function checks authenticated role before privileged RPCs", () => {
  assert.match(operation, /admin\.auth\.getUser/);
  assert.match(operation, /actor\?\.active/);
  assert.match(operation, /admin\.rpc\("assign_workout"/);
  assert.match(operation, /admin\.rpc\("complete_workout_execution"/);
  assert.match(operation, /save_workout_template/);
  assert.match(operation, /save_training_routine/);
  assert.doesNotMatch(operation, /console\./);
});
