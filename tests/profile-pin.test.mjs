import assert from "node:assert/strict";
import test from "node:test";
import {
  INITIAL_PERFIL_PIN,
  isPerfilPinValid,
  migrateDemoPerfilPins,
  withInitialPerfilPin,
} from "../src/funcionalidades/alunos/pin-perfil.mjs";

test("keeps the canonical initial profile PIN as four digits with leading zeros", () => {
  assert.equal(INITIAL_PERFIL_PIN, "0000");
  assert.match(INITIAL_PERFIL_PIN, /^\d{4}$/);
});

test("assigns the canonical PIN to a new PIN-based profile", () => {
  const profile = withInitialPerfilPin({ name: "Novo perfil", role: "practitioner" });
  assert.equal(profile.pin, "0000");
});

test("accepts the canonical PIN and rejects a different PIN", () => {
  assert.equal(isPerfilPinValid("0000", INITIAL_PERFIL_PIN), true);
  assert.equal(isPerfilPinValid("1000", INITIAL_PERFIL_PIN), false);
});

test("migrates demo PINs without changing other profiles or profile data", () => {
  const perfis = [
    { name: "Ana", pin: "1234", workouts: 8 },
    { name: "Perfil personalizado", pin: "2468", workouts: 3 },
  ];
  const migrated = migrateDemoPerfilPins(perfis, ["Ana"]);

  assert.deepEqual(migrated[0], { name: "Ana", pin: "0000", workouts: 8 });
  assert.strictEqual(migrated[1], perfis[1]);
});
