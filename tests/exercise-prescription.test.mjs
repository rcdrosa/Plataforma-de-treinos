import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { formatPrescricaoExercicio, normalizeStructuredPrescricao, prescricaoFieldsFromCatalogo, validatePrescricaoExercicio } from "../src/funcionalidades/treinos/prescricao-exercicio.mjs";
import { createSubstituicaoPrescricao, substituicoesForPrescricao } from "../src/funcionalidades/treinos/personalizacao-prescricao.mjs";
import { duplicateModeloTreino, snapshotTreinosPrescricao } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { lastExecutedCarga, registroExecutedCarga } from "../src/funcionalidades/exercicios/memoria-exercicio.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

test("bilateral e número exato são padrões compatíveis com dados antigos", () => {
  assert.equal(formatPrescricaoExercicio({ repetitions: "8 cada" }), "8 cada");
  assert.equal(formatPrescricaoExercicio({ repetitions: "30s" }), "30s");
  assert.equal(formatPrescricaoExercicio({ exactValue: 10 }), "10 rep");
});

test("lateralidade acrescenta cada lado somente ao unilateral", () => {
  assert.equal(formatPrescricaoExercicio({ exactValue: 8, prescriptionUnit: "rep", laterality: "unilateral" }), "8 rep cada lado");
  assert.equal(formatPrescricaoExercicio({ exactValue: 8, prescriptionUnit: "rep", laterality: "bilateral" }), "8 rep");
  assert.equal(formatPrescricaoExercicio({ exactValue: 30, prescriptionUnit: "s", laterality: "unilateral" }), "30s cada lado");
  assert.equal(formatPrescricaoExercicio({ exactValue: 24, prescriptionUnit: "m", laterality: "unilateral" }), "24 m cada lado");
});

test("faixa válida formata bilateral e unilateral", () => {
  const bilateral = { prescriptionMode: "range", prescriptionUnit: "rep", rangeMin: 4, rangeMax: 6 };
  assert.deepEqual(validatePrescricaoExercicio(bilateral), { valid: true, message: "" });
  assert.equal(formatPrescricaoExercicio(bilateral), "4–6 rep");
  assert.equal(formatPrescricaoExercicio({ ...bilateral, laterality: "unilateral" }), "4–6 rep cada lado");
});

test("faixa rejeita limites incompletos, iguais, invertidos e não positivos", () => {
  const base = { prescriptionMode: "range", prescriptionUnit: "rep" };
  assert.match(validatePrescricaoExercicio({ ...base, rangeMax: 6 }).message, /mínimo/);
  assert.match(validatePrescricaoExercicio({ ...base, rangeMin: 4 }).message, /máximo/);
  assert.match(validatePrescricaoExercicio({ ...base, rangeMin: 4, rangeMax: 4 }).message, /número exato/);
  assert.match(validatePrescricaoExercicio({ ...base, rangeMin: 6, rangeMax: 4 }).message, /maior/);
  assert.match(validatePrescricaoExercicio({ ...base, rangeMin: 0, rangeMax: 4 }).message, /mínimo/);
});

test("tempo e distância permanecem exatos e bloqueiam faixa", () => {
  assert.equal(validatePrescricaoExercicio({ exactValue: 30, prescriptionUnit: "s" }).valid, true);
  assert.equal(validatePrescricaoExercicio({ exactValue: 24, prescriptionUnit: "m" }).valid, true);
  assert.match(validatePrescricaoExercicio({ prescriptionMode: "range", prescriptionUnit: "s", rangeMin: 20, rangeMax: 30 }).message, /somente para repetições/);
  assert.match(validatePrescricaoExercicio({ prescriptionMode: "range", prescriptionUnit: "m", rangeMin: 20, rangeMax: 30 }).message, /somente para repetições/);
});

test("catálogo fornece ID canônico e lateralidade sem inferir pelo nome", () => {
  const selected = prescricaoFieldsFromCatalogo({ id: "aviao", name: "Avião unilateral", laterality: "unilateral", prescription: "" }, { id: "slot", repetitions: "" });
  assert.equal(selected.catalogExerciseId, "aviao");
  assert.equal(selected.laterality, "unilateral");
  const legacy = prescricaoFieldsFromCatalogo({ id: "legacy", name: "Unilateral no nome", prescription: "8 rep" }, { id: "slot", repetitions: "" });
  assert.equal(legacy.laterality, "bilateral");
});

test("duplicação e snapshot preservam a estrutura e são independentes", () => {
  const workout = { id: "w", name: "Treino", tier: "escudeiro", blocks: [{ id: "b", name: "Bloco", rounds: 3, exercises: [normalizeStructuredPrescricao({ id: "e", catalogExerciseId: "aviao", name: "Avião", repetitions: "", laterality: "unilateral", prescriptionMode: "range", prescriptionUnit: "rep", rangeMin: 4, rangeMax: 6 })] }] };
  const duplicated = duplicateModeloTreino([workout], "w", prefix => `${prefix}-copy`).copy;
  const snapshots = snapshotTreinosPrescricao([workout], ["w"]);
  assert.equal(duplicated.blocks[0].exercises[0].laterality, "unilateral");
  assert.equal(duplicated.blocks[0].exercises[0].rangeMax, 6);
  workout.blocks[0].exercises[0].rangeMax = 9;
  assert.equal(snapshots.w.blocks[0].exercises[0].rangeMax, 6);
});

test("substituição preserva escopo da prescrição e todos os campos", () => {
  const change = createSubstituicaoPrescricao({ workoutId: "w", exerciseId: "slot", replacementCatalogExerciseId: "aviao", replacementName: "Avião", laterality: "unilateral", prescriptionMode: "range", prescriptionUnit: "rep", rangeMin: 4, rangeMax: 6 }, "p1");
  assert.equal(substituicoesForPrescricao([change], "w", "p1").length, 1);
  assert.equal(substituicoesForPrescricao([change], "w", "p2").length, 0);
  assert.equal(change.replacementCatalogExerciseId, "aviao");
  assert.equal(change.rangeMax, 6);
});

test("memória acompanha ID canônico após renomeação e não é transferida na substituição", () => {
  const terra = { catalogExerciseId: "terra", name: "Terra" };
  const terraRenomeado = { catalogExerciseId: "terra", name: "Levantamento terra novo" };
  const aviao = { catalogExerciseId: "aviao", name: "Avião" };
  let memory = registroExecutedCarga({}, "ana", terra, "87 kg", "2026-08-20T10:00:00.000Z");
  memory = registroExecutedCarga(memory, "ana", aviao, "12 kg", "2026-08-20T11:00:00.000Z");
  assert.equal(lastExecutedCarga(memory, "ana", terraRenomeado), "87 kg");
  assert.equal(lastExecutedCarga(memory, "ana", aviao), "12 kg");
  assert.equal(lastExecutedCarga(memory, "bia", terra), "");
});

test("interface expõe lateralidade, modos, prévia e histórico ancorado à direita", async () => {
  const [page, css, calendario] = await Promise.all([
    readAppSource(),
    readFile(new URL("../src/app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../src/funcionalidades/acompanhamento/componentes/CalendarioTreinos.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(page, /Exercício unilateral/);
  assert.match(page, /Número exato/);
  assert.match(page, /Faixa de repetições/);
  assert.match(page, /formatPrescricaoExercicio\(exercicio\)/);
  assert.match(calendario, /formatPrescricaoExercicio\(exercicio\)/);
  assert.match(css, /\.load-history-strip>\.previous-load:first-child\{margin-left:auto\}/);
  assert.match(css, /\.load-history-strip\{[^}]*overflow-x:auto[^}]*overflow-y:hidden/);
  assert.doesNotMatch(css, /\.load-history-strip\{[^}]*direction:rtl/);
});
