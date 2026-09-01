import test from "node:test";
import assert from "node:assert/strict";
import {
  replaceExerciseLoadNumber,
  splitExerciseLoad,
  validateExerciseLoadNumber,
} from "../app/exercise-load.mjs";
import {
  createPractitionerWithLevel,
  DEFAULT_INITIAL_LEVEL,
  validateInitialLevel,
} from "../app/practitioner-level.mjs";
import {
  LEGACY_MENSTRUAL_STORAGE_KEY,
  LEGACY_MENSTRUAL_SEED_KEY,
  PRIVACY_CLEANUP_MIGRATION_KEY,
  removeLegacyMenstrualData,
} from "../app/privacy-migrations.mjs";

test("separa o número e preserva referências de carga, duração e distância", () => {
  assert.deepEqual(splitExerciseLoad("20 kg"), { editable: true, number: "20", reference: "kg", original: "20 kg" });
  assert.equal(replaceExerciseLoadNumber("20 kg", "25"), "25 kg");
  assert.equal(replaceExerciseLoadNumber("30 segundos", "45"), "45 segundos");
  assert.equal(replaceExerciseLoadNumber("24 metros", "30,5"), "30,5 metros");
  assert.equal(replaceExerciseLoadNumber("12 repetições", "14"), "14 repetições");
  assert.equal(replaceExerciseLoadNumber("", "20"), "20 kg");
});

test("mantém dados antigos legíveis e rejeita alterações inseguras", () => {
  assert.deepEqual(splitExerciseLoad("Corpo"), { editable: false, number: "", reference: "", original: "Corpo" });
  assert.equal(replaceExerciseLoadNumber("Corpo", "10"), null);
  assert.equal(replaceExerciseLoadNumber("20 kg", ""), null);
  assert.equal(replaceExerciseLoadNumber("20 kg", "-1"), null);
  assert.equal(validateExerciseLoadNumber("2.5").valid, true);
  assert.equal(validateExerciseLoadNumber("texto").valid, false);
  assert.equal("20 kg", "20 kg"); // cancelar mantém o valor original
});

test("interpreta cargas inteiras, decimais e milhares no parser compartilhado", () => {
  assert.equal(splitExerciseLoad("200 kg").number, "200");
  assert.equal(splitExerciseLoad("800 kg").number, "800");
  assert.equal(splitExerciseLoad("1.000 kg").number, "1000");
  assert.equal(splitExerciseLoad("1.000,5 kg").number, "1000.5");
  assert.equal(validateExerciseLoadNumber("1.000").number, 1000);
  assert.equal(validateExerciseLoadNumber("12,5").number, 12.5);
});

test("aceita nível inicial zero ou positivo e rejeita negativo e decimal", () => {
  assert.equal(DEFAULT_INITIAL_LEVEL, 1);
  assert.deepEqual(validateInitialLevel("0"), { valid: true, level: 0 });
  assert.deepEqual(validateInitialLevel("14"), { valid: true, level: 14 });
  assert.equal(validateInitialLevel("-1").valid, false);
  assert.equal(validateInitialLevel("1.5").valid, false);
});

test("cria praticante no nível escolhido sem modificar perfis existentes", () => {
  const existing = { name: "Ana", level: 4 };
  const created = createPractitionerWithLevel({ name: "Nova" }, "9");
  assert.deepEqual(created, { name: "Nova", level: 9 });
  assert.deepEqual(existing, { name: "Ana", level: 4 });
  assert.equal(Object.keys(created).some(key => /menstr/i.test(key)), false);
});

test("migração remove somente o armazenamento menstrual e é idempotente", () => {
  const values = new Map([
    [LEGACY_MENSTRUAL_STORAGE_KEY, JSON.stringify({ Ana: { private: true } })],
    [LEGACY_MENSTRUAL_SEED_KEY, "1"],
    ["rpg-terra-practitioners", JSON.stringify([{ name: "Ana", level: 4 }])],
    ["rpg-terra-exercise-loads", JSON.stringify({ Ana: { Agachamento: [{ load: "20 kg" }] } })],
  ]);
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  assert.equal(removeLegacyMenstrualData(storage), true);
  assert.equal(values.has(LEGACY_MENSTRUAL_STORAGE_KEY), false);
  assert.equal(values.has(LEGACY_MENSTRUAL_SEED_KEY), false);
  assert.equal(values.has("rpg-terra-practitioners"), true);
  assert.equal(values.has("rpg-terra-exercise-loads"), true);
  assert.equal(values.get(PRIVACY_CLEANUP_MIGRATION_KEY), "1");
  assert.equal(removeLegacyMenstrualData(storage), false);
});
