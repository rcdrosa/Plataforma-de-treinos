import assert from "node:assert/strict";
import test from "node:test";
import { NOTA_EXERCICIO_MAX_LENGTH, notaExercicioFor, notaExercicioKey, normalizeNotaExercicio, normalizeNotasExercicio, saveNotaExercicio } from "../src/funcionalidades/exercicios/notas-exercicio.mjs";
import { registroExecutedCarga } from "../src/funcionalidades/exercicios/memoria-exercicio.mjs";
import { createConclusaoTreino, snapshotTreinosPrescricao } from "../src/funcionalidades/treinos/operacoes-treino.mjs";

const scope = overrides => ({ practitionerId: "ana-id", prescriptionId: "prescription-1", workoutId: "workout-a", blockId: "block-a", exerciseSlotId: "slot-1", ...overrides });

test("observação começa vazia, salva, edita, apaga e sobrevive à reidratação", () => {
  const key = notaExercicioKey(scope({}));
  assert.equal(notaExercicioFor({}, key), "");
  const saved = saveNotaExercicio({}, key, "  usar a faixa azul  ");
  assert.equal(notaExercicioFor(saved, key), "usar a faixa azul");
  assert.deepEqual(normalizeNotasExercicio(JSON.parse(JSON.stringify(saved))), saved);
  assert.equal(notaExercicioFor(saveNotaExercicio(saved, key, "apoiar os pés"), key), "apoiar os pés");
  assert.deepEqual(saveNotaExercicio(saved, key, "   "), {});
});

test("limite de 300 caracteres e texto simples são preservados como dados", () => {
  const unsafe = `<b>${"x".repeat(400)}</b>`;
  const normalized = normalizeNotaExercicio(unsafe);
  assert.equal(normalized.length, NOTA_EXERCICIO_MAX_LENGTH);
  assert.match(normalized, /^<b>/);
});

test("chave mantém nota no espaço substituído e isola espaço, praticante e prescrição", () => {
  const originalKey = notaExercicioKey(scope({}));
  const notas = saveNotaExercicio({}, originalKey, "lembrar do banco");
  assert.equal(notaExercicioFor(notas, notaExercicioKey(scope({}))), "lembrar do banco");
  assert.equal(notaExercicioFor(notas, notaExercicioKey(scope({ exerciseSlotId: "slot-2" }))), "");
  assert.equal(notaExercicioFor(notas, notaExercicioKey(scope({ practitionerId: "davi-id" }))), "");
  assert.equal(notaExercicioFor(notas, notaExercicioKey(scope({ prescriptionId: "prescription-2" }))), "");
  assert.equal(notaExercicioFor(notas, notaExercicioKey(scope({ prescriptionId: "prescription-2", workoutId: "workout-a" }))), "");
});

test("nota não entra em Biblioteca nem snapshot e memória de carga segue isolada", () => {
  const workout = { id: "workout-a", name: "Treino A", tier: "escudeiro", blocks: [{ id: "block-a", name: "Base", rounds: 3, exercises: [{ id: "slot-1", catalogExerciseId: "terra", name: "Terra", repetitions: "8 rep" }] }] };
  const bibliotecaBefore = structuredClone(workout);
  const notas = saveNotaExercicio({}, notaExercicioKey(scope({})), "halter pequeno");
  const snapshots = snapshotTreinosPrescricao([workout], [workout.id]);
  assert.deepEqual(workout, bibliotecaBefore);
  assert.deepEqual(snapshots[workout.id], bibliotecaBefore);
  assert.doesNotMatch(JSON.stringify(snapshots), /halter pequeno/);
  const cargas = registroExecutedCarga({}, "ana-id", workout.blocks[0].exercises[0], "85 kg", "2026-08-23T10:00:00.000Z");
  assert.equal(cargas["ana-id"].terra[0].load, "85 kg");
  assert.equal(notaExercicioFor(notas, notaExercicioKey(scope({}))), "halter pequeno");
});

test("mesma chave recupera a observação quando o treino retorna na prescrição", () => {
  const key = notaExercicioKey(scope({}));
  assert.equal(notaExercicioFor(saveNotaExercicio({}, key, "faixa azul"), notaExercicioKey(scope({}))), "faixa azul");
});

test("mudança de ciclo não altera o escopo da observação", () => {
  assert.equal(notaExercicioKey(scope({ cycle: 1 })), notaExercicioKey(scope({ cycle: 7 })));
});

test("valor vazio equivale a apagar e recolher", () => {
  const key = notaExercicioKey(scope({}));
  assert.deepEqual(saveNotaExercicio({ [key]: "texto" }, key, ""), {});
});

test("valor somente com espaços equivale a apagar", () => {
  const key = notaExercicioKey(scope({}));
  assert.deepEqual(saveNotaExercicio({ [key]: "texto" }, key, "   "), {});
});

test("texto acima do limite é truncado em 300 caracteres", () => {
  assert.equal(normalizeNotaExercicio("a".repeat(301)).length, 300);
});

test("HTML não é interpretado pelo domínio", () => {
  assert.equal(normalizeNotaExercicio("<script>alert(1)</script>"), "<script>alert(1)</script>");
});

test("substituição canônica não altera a chave do espaço", () => {
  const before = notaExercicioKey(scope({ canonicalExerciseId: "terra" }));
  const after = notaExercicioKey(scope({ canonicalExerciseId: "stiff" }));
  assert.equal(before, after);
});

test("observação não migra para outro espaço do mesmo bloco", () => {
  assert.notEqual(notaExercicioKey(scope({ exerciseSlotId: "slot-1" })), notaExercicioKey(scope({ exerciseSlotId: "slot-2" })));
});

test("nova prescrição possui escopo vazio", () => {
  const oldKey = notaExercicioKey(scope({ prescriptionId: "old" }));
  const notas = saveNotaExercicio({}, oldKey, "texto antigo");
  assert.equal(notaExercicioFor(notas, notaExercicioKey(scope({ prescriptionId: "new" }))), "");
});

test("mesma rotina novamente prescrita não reutiliza nota anterior", () => {
  const oldKey = notaExercicioKey(scope({ prescriptionId: "2026-08-01", workoutId: "workout-a" }));
  const notas = saveNotaExercicio({}, oldKey, "texto antigo");
  assert.equal(notaExercicioFor(notas, notaExercicioKey(scope({ prescriptionId: "2026-08-23", workoutId: "workout-a" }))), "");
});

test("serialização de snapshot não contém armazenamento de observações", () => {
  const workout = { id: "w", name: "W", tier: "escudeiro", blocks: [] };
  assert.doesNotMatch(JSON.stringify(snapshotTreinosPrescricao([workout], ["w"])), /exercise-notes|observação pessoal/i);
});

test("histórico não recebe campos de observação", () => {
  const workout = { id: "workout-a", name: "Treino A", tier: "escudeiro", blocks: [{ id: "block-a", name: "Base", rounds: 1, exercises: [{ id: "slot-1", catalogExerciseId: "terra", name: "Terra", repetitions: "8 rep", load: "60 kg" }] }] };
  const plan = { totalCycles: 2, workoutIds: [workout.id], completed: [], assignedAt: "2026-08-23", updatedAt: "2026-08-23T10:00:00.000Z" };
  const notas = saveNotaExercicio({}, notaExercicioKey(scope({})), "nota secreta");
  const result = createConclusaoTreino({ studentName: "Ana", workout, workoutTier: "escudeiro", plan, letter: "A", sequence: "A", date: "2026-08-23", completedAt: "2026-08-23T11:00:00.000Z", blocks: structuredClone(workout.blocks), trainingLog: { Ana: [] }, workoutHistory: { Ana: [] }, cyclePlans: { Ana: plan }, executionId: "run-1", notasExercicio: notas, exerciseNotes: notas, notes: "nota secreta" });
  assert.equal(result.applied, true);
  assert.doesNotMatch(JSON.stringify(result.entry), /nota secreta/);
  assert.deepEqual(Object.keys(result.entry).sort(), ["blocks", "completedAt", "cyclePosition", "cycleNumber", "date", "executionId", "hadCoffee", "hadTea", "id", "letter", "prescriptionAssignedAt", "sequence", "studentId", "studentName", "workoutId", "workoutName", "workoutTier", "xpGranted"].sort());
  assert.doesNotMatch(JSON.stringify(result.workoutHistory), /nota secreta/);
});

test("Biblioteca de Treinos não recebe notas", () => {
  const workout = { id: "w", name: "W", tier: "escudeiro", blocks: [{ id: "b", name: "B", rounds: 1, exercises: [{ id: "slot", name: "Terra", repetitions: "8 rep" }] }] };
  const before = JSON.stringify(workout);
  const key = notaExercicioKey(scope({}));
  const notas = saveNotaExercicio({}, key, "nota externa");
  assert.deepEqual(Object.keys(notas), [key], "a nota fica só no armazenamento de observações, sob a própria chave");
  assert.doesNotMatch(JSON.stringify(snapshotTreinosPrescricao([workout], ["w"])), /nota externa/);
  assert.equal(JSON.stringify(workout), before);
});

