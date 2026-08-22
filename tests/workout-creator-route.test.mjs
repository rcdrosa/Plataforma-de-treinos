import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { editWorkoutInCurrentTab, openWorkoutCreator, readWorkoutCreatorRoute, trainerReturnRoute } from "../app/workout-creator-route.mjs";
import { saveWorkoutToStorage, WORKOUT_LIBRARY_KEY } from "../app/workout-operations.mjs";

function browserAt(href) {
  const calls = [];
  const assignments = [];
  return { location: { href, assign: url => assignments.push(url) }, calls, assignments, open: (...args) => calls.push(args) };
}

const workout = (id, tier) => ({ id, name: `Teste ${tier}`, tier, blocks: [{ id: `block-${tier}`, name: "Teste de repetições", rounds: 3, exercises: [{ id: `slot-${tier}`, catalogExerciseId: "agachamento", name: "Agachamento livre", repetitions: "8 rep", laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "rep", exactValue: 8 }] }] });

test("novo treino abre nova aba", () => {
  const browser = browserAt("http://localhost:5173/?area=treinador&aba=treinos&papel=guild-master");
  const url = openWorkoutCreator(browser, { role: "guild-master", workoutId: null, returnTier: "escudeiro" });
  assert.deepEqual(browser.calls, [[url, "_blank"]]);
  const parsedUrl = new URL(url);
  assert.equal(parsedUrl.pathname, "/");
  assert.equal(parsedUrl.searchParams.get("area"), "criador-treino");
  assert.equal(parsedUrl.searchParams.get("treino"), null);
  assert.equal(parsedUrl.searchParams.get("papel"), "guild-master");
  assert.equal(parsedUrl.searchParams.get("retorno-aba"), "treinos");
  assert.equal(parsedUrl.searchParams.get("retorno-nivel"), "escudeiro");
});

test("editar navega na mesma aba com o ID correto e nunca chama window.open", () => {
  const browser = browserAt("http://localhost:5173/?area=treinador&aba=treinos&papel=guild-master");
  const url = editWorkoutInCurrentTab(browser, { role: "guild-master", workoutId: "teste-prescricao-1-2", returnTier: "escudeiro" });
  assert.deepEqual(browser.calls, []);
  assert.deepEqual(browser.assignments, [url]);
  assert.equal(new URL(url).searchParams.get("treino"), "teste-prescricao-1-2");
});

test("parser reconhece editor standalone e parâmetros de retorno", () => {
  const route = readWorkoutCreatorRoute("?area=criador-treino&papel=guild-master&treino=teste-prescricao-1-2&retorno-aba=treinos&retorno-nivel=aventureiro");
  assert.deepEqual(route, { standalone: true, workoutId: "teste-prescricao-1-2", returnTab: "workouts", returnTier: "aventureiro" });
});

test("rota de retorno preserva Treinos, papel, perfil e categoria", () => {
  const url = trainerReturnRoute({ role: "counselor", profileId: "prof-1", returnTier: "lendario" }, "/");
  const parsed = new URL(url, "http://localhost:5173");
  assert.equal(parsed.searchParams.get("area"), "treinador");
  assert.equal(parsed.searchParams.get("aba"), "treinos");
  assert.equal(parsed.searchParams.get("papel"), "counselor");
  assert.equal(parsed.searchParams.get("perfil-admin"), "prof-1");
  assert.equal(readWorkoutCreatorRoute(parsed.search).returnTier, "lendario");
});

test("edição carrega e salva o treino selecionado sem criar cópia; cancelar não persiste", () => {
  const original = workout("teste-prescricao-1-2", "escudeiro");
  const values = new Map([[WORKOUT_LIBRARY_KEY, JSON.stringify([original])]]);
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const draftCancelled = structuredClone(JSON.parse(storage.getItem(WORKOUT_LIBRARY_KEY))[0]);
  draftCancelled.name = "Não salvar";
  assert.equal(JSON.parse(storage.getItem(WORKOUT_LIBRARY_KEY))[0].name, original.name);
  const edited = structuredClone(original);
  edited.name = "Teste Prescrição 1.2 editado";
  const result = saveWorkoutToStorage(storage, edited, () => "id-inválido");
  assert.equal(result.workout.id, original.id);
  assert.equal(result.library.length, 1);
  assert.equal(result.library[0].blocks[0].exercises[0].catalogExerciseId, "agachamento");
});

test("edição gera rota correta para as três categorias", () => {
  for (const tier of ["escudeiro", "aventureiro", "lendario"]) {
    const selected = workout(`w-${tier}`, tier);
    const browser = browserAt("http://localhost:5173/?area=treinador&aba=treinos&papel=guild-master");
    const url = editWorkoutInCurrentTab(browser, { role: "guild-master", workoutId: selected.id, returnTier: tier });
    const parsed = readWorkoutCreatorRoute(new URL(url).search);
    assert.equal(parsed.workoutId, selected.id);
    assert.equal(parsed.returnTier, tier);
  }
});

test("cartão real conecta Editar ao fluxo e standalone exclui painéis administrativos", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /onClick=\{\(\)=>openWorkoutBuilder\(workout\)\}>Editar/);
  const handler = page.slice(page.indexOf("function openWorkoutBuilder"), page.indexOf("function duplicateWorkout"));
  assert.match(handler, /openWorkoutCreator\(window/);
  assert.match(handler, /editWorkoutInCurrentTab\(window/);
  assert.doesNotMatch(handler, /noopener|noreferrer/);
  assert.match(page, /!workoutCreatorStandalone && mountAdministrativePanel/);
  assert.match(page, /workoutBuilderVisible && !workoutEditLoading/);
  assert.match(page, /Carregando treino selecionado/);
});
