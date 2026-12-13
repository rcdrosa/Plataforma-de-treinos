import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { NOTA_EXERCICIO_MAX_LENGTH, notaExercicioFor, notaExercicioKey, normalizeNotaExercicio, normalizeNotasExercicio, saveNotaExercicio } from "../src/funcionalidades/exercicios/notas-exercicio.mjs";
import { registroExecutedCarga } from "../src/funcionalidades/exercicios/memoria-exercicio.mjs";
import { snapshotTreinosPrescricao } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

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

test("interface limita controles ao Treino de hoje, usa texto React e protege rascunho", async () => {
  const [page, css] = await Promise.all([readAppSource(), readFile(new URL("../src/app/globals.css", import.meta.url), "utf8")]);
  const treinoStart = page.indexOf('className="gr-training');
  const training = page.slice(treinoStart, page.indexOf("{pendingHistoricoEntry", treinoStart));
  assert.match(training, /\+ Observação/);
  assert.match(training, /maxLength=\{NOTA_EXERCICIO_MAX_LENGTH\}/);
  assert.match(training, /<p>\{savedNotaExercicio\}<\/p>/);
  assert.match(page, /Descartar o texto ainda não salvo\?/);
  assert.match(page, /if \(!hasUnsavedNotaExercicio && !hasUnsavedPrescricao\) return;[\s\S]*addEventListener\("beforeunload"/);
  assert.match(page, /studentMemoryId[\s\S]*prescricaoAlunoSignature[\s\S]*baseCurrentTreino\.id[\s\S]*blockId[\s\S]*exerciseSlotId/);
  assert.doesNotMatch(page.slice(page.indexOf("function TrainerPanel"), page.indexOf('className="gr-training')), /exercise-note-add/);
  assert.match(css, /\.exercise-note\{[^}]*grid-column:2\/-1/);
  assert.match(css, /@media\(max-width:760px\)[^{]*\{\.exercise-note\{grid-column:1\/-1/);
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

test("histórico não recebe campos de observação", async () => {
  const page = await readAppSource();
  const conclusao = page.slice(page.indexOf("function completeTreino"), page.indexOf("function historicoCargasForExercicio"));
  assert.doesNotMatch(conclusao, /notasExercicio|notaExercicioFor|notaKeyFor/);
});

test("catálogo de exercícios não recebe notas", async () => {
  const page = await readAppSource();
  // A asserção original usava dois marcadores em ordem invertida (trecho sempre vazio); agora confere a função de verdade.
  const start = page.indexOf("function normalizeAdminExercicios");
  assert.ok(start >= 0);
  assert.doesNotMatch(page.slice(start, page.indexOf("\n}\n", start)), /note|observa/i);
});

test("Biblioteca de Treinos não recebe notas", () => {
  const workout = { id: "w", name: "W", tier: "escudeiro", blocks: [{ id: "b", name: "B", rounds: 1, exercises: [{ id: "slot", name: "Terra", repetitions: "8 rep" }] }] };
  const before = JSON.stringify(workout);
  saveNotaExercicio({}, notaExercicioKey(scope({})), "nota externa");
  assert.equal(JSON.stringify(workout), before);
});

test("áreas administrativas não recebem controles de observação", async () => {
  const page = await readAppSource();
  const beforeTreino = page.slice(0, page.indexOf('className="gr-training'));
  assert.doesNotMatch(beforeTreino, /className="exercise-note/);
});
