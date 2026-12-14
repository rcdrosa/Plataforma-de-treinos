import assert from "node:assert/strict";
import test from "node:test";
import { calendarioCountLabel, calendarioMonth, calendarioYears, entriesByDay, formatCalendarioDate, shiftMonth } from "../src/funcionalidades/acompanhamento/calendario-treinos.mjs";
import { createSubstituicaoPrescricao, substituicoesForPrescricao } from "../src/funcionalidades/treinos/personalizacao-prescricao.mjs";
import { historicalNivelTreino, normalizeNivelTreino, TERRA_INSTITUTIONAL_ORANGE, NIVEIS_TREINO, nivelTreinoMeta } from "../src/funcionalidades/treinos/niveis-treino.mjs";
import { matchesPermanentDeleteConfirmation } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { isPerfilPinValid } from "../src/funcionalidades/alunos/pin-perfil.mjs";

test("categorias possuem uma fonte única e Escudeiro não reutiliza o laranja institucional", () => {
  assert.deepEqual(NIVEIS_TREINO.map(item => item.value), ["escudeiro", "aventureiro", "lendario"]);
  assert.equal(nivelTreinoMeta("escudeiro").accent.toUpperCase(), "#D2B56B");
  assert.notEqual(nivelTreinoMeta("escudeiro").accent.toUpperCase(), TERRA_INSTITUTIONAL_ORANGE);
  assert.equal(normalizeNivelTreino("desconhecido"), "escudeiro");
});

test("categoria histórica preservada vence mudanças posteriores da Biblioteca e legado tem fallback", () => {
  const editedBiblioteca = [{ id: "workout-a", tier: "lendario" }];
  assert.equal(historicalNivelTreino({ workoutId: "workout-a", workoutTier: "escudeiro" }, editedBiblioteca), "escudeiro");
  assert.equal(historicalNivelTreino({ workoutId: "workout-a" }, editedBiblioteca), "lendario");
  assert.equal(historicalNivelTreino({ workoutId: "ausente" }, editedBiblioteca), "escudeiro");
});

test("calendário trata viradas de ano, ano bissexto e quantidade por dia", () => {
  assert.deepEqual(shiftMonth({ year: 2026, month: 0 }, -1), { year: 2025, month: 11 });
  assert.deepEqual(shiftMonth({ year: 2025, month: 11 }, 1), { year: 2026, month: 0 });
  assert.equal(calendarioMonth(2024, 1, []).totalDays, 29);
  assert.equal(calendarioMonth(2025, 1, []).totalDays, 28);
  assert.equal(calendarioMonth(2026, 3, []).totalDays, 30);
  assert.equal(calendarioMonth(2026, 6, []).totalDays, 31);
  const entries = [{ id: "a", date: "2026-07-26" }, { id: "b", date: "2026-07-26" }, { id: "c", date: "2026-07-25" }];
  assert.equal(entriesByDay(entries, 2026, 6).get(26).length, 2);
  assert.equal(entriesByDay(entries, 2026, 7).size, 0);
});

test("calendário conta snapshots únicos e usa singular e plural corretos", () => {
  const entries = [
    { id: "snapshot-a", date: "2026-07-26", blocks: [{ id: "a" }, { id: "b" }] },
    { id: "snapshot-a", date: "2026-07-26", blocks: [{ id: "a" }, { id: "b" }] },
    { id: "snapshot-b", date: "2026-07-26", blocks: [{ id: "c" }] },
  ];
  const day = entriesByDay(entries, 2026, 6).get(26);
  assert.deepEqual(day.map(entry => entry.id), ["snapshot-a", "snapshot-b"]);
  assert.equal(calendarioCountLabel(day.length), "2 treinos realizados");
  assert.equal(calendarioCountLabel(1), "1 treino realizado");
});

test("data completa preserva preposições minúsculas em português", () => {
  assert.equal(formatCalendarioDate(new Date(2026, 6, 26, 12)), "Domingo, 26 de julho de 2026");
});

test("anos do calendário começam no primeiro registro e terminam no atual", () => {
  assert.deepEqual(calendarioYears([{ date: "2024-02-29" }, { date: "2026-07-26" }], new Date(2026, 7, 20)), [2024, 2025, 2026]);
  assert.deepEqual(calendarioYears([], new Date(2026, 7, 20)), [2026]);
});

test("personalização fica vinculada à prescrição atual e não passa à seguinte", () => {
  const change = createSubstituicaoPrescricao({ workoutId: "a", exerciseId: "terra", replacementName: "Stiff" }, "prescricao-1");
  assert.equal(substituicoesForPrescricao([change], "a", "prescricao-1").length, 1);
  assert.equal(substituicoesForPrescricao([change], "a", "prescricao-2").length, 0);
  assert.equal(substituicoesForPrescricao([change], "b", "prescricao-1").length, 0);
});

test("exclusão permanente exige excluir e edição exige PIN correto do Mestre", () => {
  assert.equal(matchesPermanentDeleteConfirmation("errado"), false);
  assert.equal(matchesPermanentDeleteConfirmation("excluir"), true);
  assert.equal(isPerfilPinValid("0000", "0000"), true);
  assert.equal(isPerfilPinValid("1000", "0000"), false);
});
