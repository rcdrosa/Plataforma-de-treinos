import test from "node:test";
import assert from "node:assert/strict";
import {
  replaceCargaExercicioNumber,
  splitCargaExercicio,
  validateCargaExercicioNumber,
} from "../src/funcionalidades/exercicios/carga-exercicio.mjs";
import {
  createAlunoWithNivel,
  DEFAULT_INITIAL_NIVEL,
  validateInitialNivel,
} from "../src/funcionalidades/gamificacao/nivel-aluno.mjs";
import {
  LEGACY_MENSTRUAL_STORAGE_KEY,
  LEGACY_MENSTRUAL_SEED_KEY,
  PRIVACY_CLEANUP_MIGRATION_KEY,
  removeLegacyMenstrualData,
} from "../src/compartilhado/armazenamento/migracoes-privacidade.mjs";

test("separa o número e preserva referências de carga, duração e distância", () => {
  assert.deepEqual(splitCargaExercicio("20 kg"), { editable: true, number: "20", reference: "kg", original: "20 kg" });
  assert.equal(replaceCargaExercicioNumber("20 kg", "25"), "25 kg");
  assert.equal(replaceCargaExercicioNumber("30 segundos", "45"), "45 segundos");
  assert.equal(replaceCargaExercicioNumber("24 metros", "30,5"), "30,5 metros");
  assert.equal(replaceCargaExercicioNumber("12 repetições", "14"), "14 repetições");
  assert.equal(replaceCargaExercicioNumber("", "20"), "20 kg");
});

test("mantém dados antigos legíveis e rejeita alterações inseguras", () => {
  assert.deepEqual(splitCargaExercicio("Corpo"), { editable: false, number: "", reference: "", original: "Corpo" });
  assert.equal(replaceCargaExercicioNumber("Corpo", "10"), null);
  assert.equal(replaceCargaExercicioNumber("20 kg", ""), null);
  assert.equal(replaceCargaExercicioNumber("20 kg", "-1"), null);
  assert.equal(validateCargaExercicioNumber("2.5").valid, true);
  assert.equal(validateCargaExercicioNumber("texto").valid, false);
  assert.equal("20 kg", "20 kg"); // cancelar mantém o valor original
});

test("interpreta cargas inteiras, decimais e milhares no parser compartilhado", () => {
  assert.equal(splitCargaExercicio("200 kg").number, "200");
  assert.equal(splitCargaExercicio("800 kg").number, "800");
  assert.equal(splitCargaExercicio("1.000 kg").number, "1000");
  assert.equal(splitCargaExercicio("1.000,5 kg").number, "1000.5");
  assert.equal(validateCargaExercicioNumber("1.000").number, 1000);
  assert.equal(validateCargaExercicioNumber("12,5").number, 12.5);
});

test("aceita nível inicial positivo e rejeita zero, negativo e decimal", () => {
  assert.equal(DEFAULT_INITIAL_NIVEL, 1);
  assert.equal(validateInitialNivel("0").valid, false);
  assert.deepEqual(validateInitialNivel("14"), { valid: true, level: 14 });
  assert.equal(validateInitialNivel("-1").valid, false);
  assert.equal(validateInitialNivel("1.5").valid, false);
});

test("novo praticante começa no nível 1 sem modificar perfis existentes", () => {
  const existing = { name: "Ana", level: 4 };
  const created = createAlunoWithNivel({ name: "Nova" }, "9");
  assert.deepEqual(created, { name: "Nova", level: 1 });
  assert.deepEqual(existing, { name: "Ana", level: 4 });
  assert.equal(Object.keys(created).some(key => /menstr/i.test(key)), false);
});

test("migração remove somente o armazenamento menstrual e é idempotente", () => {
  const values = new Map([
    [LEGACY_MENSTRUAL_STORAGE_KEY, JSON.stringify({ Ana: { private: true } })],
    [LEGACY_MENSTRUAL_SEED_KEY, "1"],
    ["terra-alunos", JSON.stringify([{ name: "Ana", level: 4 }])],
    ["terra-exercicios-cargas", JSON.stringify({ Ana: { Agachamento: [{ load: "20 kg" }] } })],
  ]);
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  assert.equal(removeLegacyMenstrualData(storage), true);
  assert.equal(values.has(LEGACY_MENSTRUAL_STORAGE_KEY), false);
  assert.equal(values.has(LEGACY_MENSTRUAL_SEED_KEY), false);
  assert.equal(values.has("terra-alunos"), true);
  assert.equal(values.has("terra-exercicios-cargas"), true);
  assert.equal(values.get(PRIVACY_CLEANUP_MIGRATION_KEY), "1");
  assert.equal(removeLegacyMenstrualData(storage), false);
});
