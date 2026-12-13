import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { EXERCISE_NOTE_MAX_LENGTH, exerciseNoteFor, exerciseNoteKey, normalizeExerciseNote, normalizeExerciseNotes, saveExerciseNote } from "../app/exercise-notes.mjs";
import { recordExecutedLoad } from "../app/exercise-memory.mjs";
import { snapshotPrescriptionWorkouts } from "../app/workout-operations.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const scope = overrides => ({ practitionerId: "ana-id", prescriptionId: "prescription-1", workoutId: "workout-a", blockId: "block-a", exerciseSlotId: "slot-1", ...overrides });

test("observação começa vazia, salva, edita, apaga e sobrevive à reidratação", () => {
  const key = exerciseNoteKey(scope({}));
  assert.equal(exerciseNoteFor({}, key), "");
  const saved = saveExerciseNote({}, key, "  usar a faixa azul  ");
  assert.equal(exerciseNoteFor(saved, key), "usar a faixa azul");
  assert.deepEqual(normalizeExerciseNotes(JSON.parse(JSON.stringify(saved))), saved);
  assert.equal(exerciseNoteFor(saveExerciseNote(saved, key, "apoiar os pés"), key), "apoiar os pés");
  assert.deepEqual(saveExerciseNote(saved, key, "   "), {});
});

test("limite de 300 caracteres e texto simples são preservados como dados", () => {
  const unsafe = `<b>${"x".repeat(400)}</b>`;
  const normalized = normalizeExerciseNote(unsafe);
  assert.equal(normalized.length, EXERCISE_NOTE_MAX_LENGTH);
  assert.match(normalized, /^<b>/);
});

test("chave mantém nota no espaço substituído e isola espaço, praticante e prescrição", () => {
  const originalKey = exerciseNoteKey(scope({}));
  const notes = saveExerciseNote({}, originalKey, "lembrar do banco");
  assert.equal(exerciseNoteFor(notes, exerciseNoteKey(scope({}))), "lembrar do banco");
  assert.equal(exerciseNoteFor(notes, exerciseNoteKey(scope({ exerciseSlotId: "slot-2" }))), "");
  assert.equal(exerciseNoteFor(notes, exerciseNoteKey(scope({ practitionerId: "davi-id" }))), "");
  assert.equal(exerciseNoteFor(notes, exerciseNoteKey(scope({ prescriptionId: "prescription-2" }))), "");
  assert.equal(exerciseNoteFor(notes, exerciseNoteKey(scope({ prescriptionId: "prescription-2", workoutId: "workout-a" }))), "");
});

test("nota não entra em Biblioteca nem snapshot e memória de carga segue isolada", () => {
  const workout = { id: "workout-a", name: "Treino A", tier: "escudeiro", blocks: [{ id: "block-a", name: "Base", rounds: 3, exercises: [{ id: "slot-1", catalogExerciseId: "terra", name: "Terra", repetitions: "8 rep" }] }] };
  const libraryBefore = structuredClone(workout);
  const notes = saveExerciseNote({}, exerciseNoteKey(scope({})), "halter pequeno");
  const snapshots = snapshotPrescriptionWorkouts([workout], [workout.id]);
  assert.deepEqual(workout, libraryBefore);
  assert.deepEqual(snapshots[workout.id], libraryBefore);
  assert.doesNotMatch(JSON.stringify(snapshots), /halter pequeno/);
  const loads = recordExecutedLoad({}, "ana-id", workout.blocks[0].exercises[0], "85 kg", "2026-08-23T10:00:00.000Z");
  assert.equal(loads["ana-id"].terra[0].load, "85 kg");
  assert.equal(exerciseNoteFor(notes, exerciseNoteKey(scope({}))), "halter pequeno");
});

test("interface limita controles ao Treino de hoje, usa texto React e protege rascunho", async () => {
  const [page, css] = await Promise.all([readAppSource(), readFile(new URL("../app/globals.css", import.meta.url), "utf8")]);
  const trainingStart = page.indexOf('className="gr-training');
  const training = page.slice(trainingStart, page.indexOf("{pendingHistoryEntry", trainingStart));
  assert.match(training, /\+ Observação/);
  assert.match(training, /maxLength=\{EXERCISE_NOTE_MAX_LENGTH\}/);
  assert.match(training, /<p>\{savedExerciseNote\}<\/p>/);
  assert.match(page, /Descartar o texto ainda não salvo\?/);
  assert.match(page, /if \(!hasUnsavedExerciseNote && !hasUnsavedPrescription\) return;[\s\S]*addEventListener\("beforeunload"/);
  assert.match(page, /studentMemoryId[\s\S]*studentPrescriptionSignature[\s\S]*baseCurrentWorkout\.id[\s\S]*blockId[\s\S]*exerciseSlotId/);
  assert.doesNotMatch(page.slice(page.indexOf("function TrainerPanel"), page.indexOf('className="gr-training')), /exercise-note-add/);
  assert.match(css, /\.exercise-note\{[^}]*grid-column:2\/-1/);
  assert.match(css, /@media\(max-width:760px\)[^{]*\{\.exercise-note\{grid-column:1\/-1/);
});

test("mesma chave recupera a observação quando o treino retorna na prescrição", () => {
  const key = exerciseNoteKey(scope({}));
  assert.equal(exerciseNoteFor(saveExerciseNote({}, key, "faixa azul"), exerciseNoteKey(scope({}))), "faixa azul");
});

test("mudança de ciclo não altera o escopo da observação", () => {
  assert.equal(exerciseNoteKey(scope({ cycle: 1 })), exerciseNoteKey(scope({ cycle: 7 })));
});

test("valor vazio equivale a apagar e recolher", () => {
  const key = exerciseNoteKey(scope({}));
  assert.deepEqual(saveExerciseNote({ [key]: "texto" }, key, ""), {});
});

test("valor somente com espaços equivale a apagar", () => {
  const key = exerciseNoteKey(scope({}));
  assert.deepEqual(saveExerciseNote({ [key]: "texto" }, key, "   "), {});
});

test("texto acima do limite é truncado em 300 caracteres", () => {
  assert.equal(normalizeExerciseNote("a".repeat(301)).length, 300);
});

test("HTML não é interpretado pelo domínio", () => {
  assert.equal(normalizeExerciseNote("<script>alert(1)</script>"), "<script>alert(1)</script>");
});

test("substituição canônica não altera a chave do espaço", () => {
  const before = exerciseNoteKey(scope({ canonicalExerciseId: "terra" }));
  const after = exerciseNoteKey(scope({ canonicalExerciseId: "stiff" }));
  assert.equal(before, after);
});

test("observação não migra para outro espaço do mesmo bloco", () => {
  assert.notEqual(exerciseNoteKey(scope({ exerciseSlotId: "slot-1" })), exerciseNoteKey(scope({ exerciseSlotId: "slot-2" })));
});

test("nova prescrição possui escopo vazio", () => {
  const oldKey = exerciseNoteKey(scope({ prescriptionId: "old" }));
  const notes = saveExerciseNote({}, oldKey, "texto antigo");
  assert.equal(exerciseNoteFor(notes, exerciseNoteKey(scope({ prescriptionId: "new" }))), "");
});

test("mesma rotina novamente prescrita não reutiliza nota anterior", () => {
  const oldKey = exerciseNoteKey(scope({ prescriptionId: "2026-08-01", workoutId: "workout-a" }));
  const notes = saveExerciseNote({}, oldKey, "texto antigo");
  assert.equal(exerciseNoteFor(notes, exerciseNoteKey(scope({ prescriptionId: "2026-08-23", workoutId: "workout-a" }))), "");
});

test("serialização de snapshot não contém armazenamento de observações", () => {
  const workout = { id: "w", name: "W", tier: "escudeiro", blocks: [] };
  assert.doesNotMatch(JSON.stringify(snapshotPrescriptionWorkouts([workout], ["w"])), /exercise-notes|observação pessoal/i);
});

test("histórico não recebe campos de observação", async () => {
  const page = await readAppSource();
  const completion = page.slice(page.indexOf("function completeWorkout"), page.indexOf("function loadHistoryForExercise"));
  assert.doesNotMatch(completion, /exerciseNotes|exerciseNoteFor|noteKeyFor/);
});

test("catálogo de exercícios não recebe notas", async () => {
  const page = await readAppSource();
  // A asserção original usava dois marcadores em ordem invertida (trecho sempre vazio); agora confere a função de verdade.
  const start = page.indexOf("function normalizeAdminExercises");
  assert.ok(start >= 0);
  assert.doesNotMatch(page.slice(start, page.indexOf("\n}\n", start)), /note|observa/i);
});

test("Biblioteca de Treinos não recebe notas", () => {
  const workout = { id: "w", name: "W", tier: "escudeiro", blocks: [{ id: "b", name: "B", rounds: 1, exercises: [{ id: "slot", name: "Terra", repetitions: "8 rep" }] }] };
  const before = JSON.stringify(workout);
  saveExerciseNote({}, exerciseNoteKey(scope({})), "nota externa");
  assert.equal(JSON.stringify(workout), before);
});

test("áreas administrativas não recebem controles de observação", async () => {
  const page = await readAppSource();
  const beforeTraining = page.slice(0, page.indexOf('className="gr-training'));
  assert.doesNotMatch(beforeTraining, /className="exercise-note/);
});
