import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  saveWorkoutToStorage,
  WORKOUT_LIBRARY_KEY,
} from "../app/workout-operations.mjs";

const original = {
  id: "workout-original",
  name: "Treino Original",
  tier: "escudeiro",
  description: "Informação geral preservada",
  blocks: [{
    id: "block-original",
    name: "Bloco Original",
    rounds: 2,
    exercises: [{
      id: "exercise-original",
      name: "Agachamento",
      repetitions: "8",
      defaultLoad: "20 kg",
      rest: "60s",
      notes: "Movimento controlado",
    }],
  }],
};

function memoryStorage(initial = {}, failWrite = false) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      if (failWrite) throw new Error("storage failure");
      values.set(key, value);
    },
  };
}

test("fluxo canônico edita nome, bloco, exercício e parâmetros sem trocar ID ou duplicar", () => {
  const storage = memoryStorage({ [WORKOUT_LIBRARY_KEY]: JSON.stringify([original]) });
  const draft = structuredClone(original);
  draft.name = "Treino Atualizado";
  draft.blocks[0].name = "Bloco Atualizado";
  draft.blocks[0].rounds = 4;
  draft.blocks[0].exercises[0].name = "Agachamento frontal";
  draft.blocks[0].exercises[0].repetitions = "10";
  draft.blocks[0].exercises[0].rest = "90s";

  const result = saveWorkoutToStorage(storage, draft, () => {
    throw new Error("edição não deve criar IDs");
  });
  const restartedLibrary = JSON.parse(storage.getItem(WORKOUT_LIBRARY_KEY));

  assert.equal(result.workout.id, original.id);
  assert.equal(restartedLibrary.length, 1);
  assert.equal(restartedLibrary[0].name, "Treino Atualizado");
  assert.equal(restartedLibrary[0].blocks[0].name, "Bloco Atualizado");
  assert.equal(restartedLibrary[0].blocks[0].rounds, 4);
  assert.equal(restartedLibrary[0].blocks[0].exercises[0].name, "Agachamento frontal");
  assert.equal(restartedLibrary[0].blocks[0].exercises[0].repetitions, "10");
  assert.equal(restartedLibrary[0].blocks[0].exercises[0].rest, "90s");
  assert.equal("defaultLoad" in restartedLibrary[0].blocks[0].exercises[0], false);
  assert.equal(restartedLibrary[0].description, original.description);
});

test("falha de persistência propaga erro e mantém o modelo canônico anterior", () => {
  const storage = memoryStorage({ [WORKOUT_LIBRARY_KEY]: JSON.stringify([original]) }, true);
  const draft = { ...structuredClone(original), name: "Não deve persistir" };
  assert.throws(() => saveWorkoutToStorage(storage, draft, () => "unused"), /storage failure/);
  assert.deepEqual(JSON.parse(storage.getItem(WORKOUT_LIBRARY_KEY)), [original]);
});

test("edição de ID ausente é recusada sem criar uma cópia", () => {
  const storage = memoryStorage({ [WORKOUT_LIBRARY_KEY]: JSON.stringify([original]) });
  const missing = { ...structuredClone(original), id: "workout-arquivado" };
  assert.throws(() => saveWorkoutToStorage(storage, missing, () => "copy"), /archived-or-missing/);
  assert.deepEqual(JSON.parse(storage.getItem(WORKOUT_LIBRARY_KEY)), [original]);
});

test("interface retorna à Biblioteca somente após confirmação e preserva formulário na falha", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const saveCall = page.indexOf("saveWorkoutToStorage(window.localStorage");
  const returnCall = page.indexOf('window.location.assign(trainerReturnRoute(', saveCall);
  const catchCall = page.indexOf('setWorkoutSaveNotice("Não foi possível salvar.');
  assert.ok(saveCall >= 0);
  assert.ok(returnCall > saveCall);
  assert.ok(catchCall > returnCall);
  assert.match(page, /trainerReturnRoute\(\{ role: currentRole/);
  assert.match(page, /setWorkoutDraftInitial\(JSON\.stringify\(result\.workout\)\)/);
  assert.match(page, /O formulário foi preservado para uma nova tentativa/);
  assert.match(page, /trainerWorkoutLibrary: params\.get\("area"\) === "treinador" && params\.get\("aba"\) === "treinos"/);
  assert.match(page, /adminTabOverride \?\? \(route\.trainerWorkoutLibrary \? "workouts" : "exercises"\)/);
});

test("Visualizar abre o treino escolhido em diálogo somente leitura e fecha pelas três formas", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(page, /aria-label={`Visualizar \$\{workout\.name\}`}/);
  assert.match(page, /onClick=\{\(\)=>setPreviewWorkout\(workout\)\}>Visualizar/);
  assert.match(page, /role="dialog" aria-modal="true" aria-labelledby="workout-preview-title"/);
  assert.match(page, /previewWorkout\.blocks\.map\(\(block, blockIndex\)/);
  assert.match(page, /block\.exercises\.map\(exercise/);
  assert.doesNotMatch(page, /<dt>Carga<\/dt>/);
  assert.match(page, /aria-label="Fechar visualização do treino"/);
  assert.match(page, /workout-preview-backdrop" onClick=\{\(\) => setPreviewWorkout\(null\)\}/);
  assert.match(page, /event\.key === "Escape"\) setPreviewWorkout\(null\)/);
  assert.doesNotMatch(page, /workout-preview-dialog[\s\S]{0,2500}(duplicateWorkout|removeWorkout|openWorkoutBuilder)/);
  assert.match(css, /width:clamp\(340px,30vw,520px\)/);
  assert.match(css, /max-height:min\(86vh,900px\);overflow:auto/);
});
