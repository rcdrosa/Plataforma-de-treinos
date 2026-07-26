import assert from "node:assert/strict";
import test from "node:test";
import {
  INITIAL_PROFILE_PIN,
  isProfilePinValid,
  migrateDemoProfilePins,
  withInitialProfilePin,
} from "../app/profile-pin.mjs";

test("keeps the canonical initial profile PIN as four digits with leading zeros", () => {
  assert.equal(INITIAL_PROFILE_PIN, "0000");
  assert.match(INITIAL_PROFILE_PIN, /^\d{4}$/);
});

test("assigns the canonical PIN to a new PIN-based profile", () => {
  const profile = withInitialProfilePin({ name: "Novo perfil", role: "practitioner" });
  assert.equal(profile.pin, "0000");
});

test("accepts the canonical PIN and rejects a different PIN", () => {
  assert.equal(isProfilePinValid("0000", INITIAL_PROFILE_PIN), true);
  assert.equal(isProfilePinValid("1000", INITIAL_PROFILE_PIN), false);
});

test("migrates demo PINs without changing other profiles or profile data", () => {
  const profiles = [
    { name: "Ana", pin: "1234", workouts: 8 },
    { name: "Perfil personalizado", pin: "2468", workouts: 3 },
  ];
  const migrated = migrateDemoProfilePins(profiles, ["Ana"]);

  assert.deepEqual(migrated[0], { name: "Ana", pin: "0000", workouts: 8 });
  assert.strictEqual(migrated[1], profiles[1]);
});
