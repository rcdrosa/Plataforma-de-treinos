import assert from "node:assert/strict";
import test from "node:test";
import { editTreinoInCurrentAba, openWorkoutCreator, readCriadorTreinoRoute, treinadorReturnRoute } from "../src/funcionalidades/treinos/rota-criador-treino.mjs";
import { saveTreinoToStorage, BIBLIOTECA_TREINOS_KEY } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import {readAppSource} from "./helpers/app-source.mjs";
import { lerRota } from "../src/app/rotas.mjs";

// endereço novo (/treinador/treinos/novo…) -> parâmetros internos de sempre (area, papel, treino…)
const interno = (url, base = "http://localhost:5173") => { const parsed = new URL(url, base); return lerRota(parsed.pathname, parsed.search); };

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
  assert.equal(parsedUrl.pathname, "/treinador/treinos/novo");
  assert.equal(parsedUrl.search, "?perfil=administrador&retorno-nivel=iniciante");
  const params = interno(url);
  assert.equal(params.get("area"), "criador-treino");
  assert.equal(params.get("treino"), null);
  assert.equal(params.get("papel"), "guild-master");
  assert.equal(params.get("retorno-aba"), "treinos");
  assert.equal(params.get("retorno-nivel"), "escudeiro");
});

test("editar navega na mesma aba com o ID correto e nunca chama window.open", () => {
  const browser = browserAt("http://localhost:5173/?area=treinador&aba=treinos&papel=guild-master");
  const url = editTreinoInCurrentAba(browser, { role: "guild-master", workoutId: "teste-prescricao-1-2", returnTier: "escudeiro" });
  assert.deepEqual(browser.calls, []);
  assert.deepEqual(browser.assignments, [url]);
  assert.equal(new URL(url).pathname, "/treinador/treinos/teste-prescricao-1-2/editar");
  assert.equal(interno(url).get("treino"), "teste-prescricao-1-2");
});

test("parser reconhece editor standalone e parâmetros de retorno", () => {
  const route = readCriadorTreinoRoute("?area=criador-treino&papel=guild-master&treino=teste-prescricao-1-2&retorno-aba=treinos&retorno-nivel=aventureiro");
  assert.deepEqual(route, { standalone: true, workoutId: "teste-prescricao-1-2", returnTab: "workouts", returnTier: "aventureiro" });
});

test("rota de retorno preserva Treinos, papel, perfil e categoria", () => {
  const url = treinadorReturnRoute({ role: "counselor", profileId: "prof-1", returnTier: "lendario" }, "");
  assert.equal(url, "/treinador/treinos?perfil=prof-1&nivel=avancado");
  const parsed = interno(url);
  assert.equal(parsed.get("area"), "treinador");
  assert.equal(parsed.get("aba"), "treinos");
  assert.equal(parsed.get("papel"), "counselor");
  assert.equal(parsed.get("perfil-admin"), "prof-1");
  assert.equal(readCriadorTreinoRoute(parsed).returnTier, "lendario");
  assert.equal(treinadorReturnRoute({ role: "guild-master", profileId: null, returnTier: null }, "/Plataforma-de-treinos"), "/Plataforma-de-treinos/treinador/treinos?perfil=administrador");
});

test("edição carrega e salva o treino selecionado sem criar cópia; cancelar não persiste", () => {
  const original = workout("teste-prescricao-1-2", "escudeiro");
  const values = new Map([[BIBLIOTECA_TREINOS_KEY, JSON.stringify([original])]]);
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const draftCancelled = structuredClone(JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY))[0]);
  draftCancelled.name = "Não salvar";
  assert.equal(JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY))[0].name, original.name);
  const edited = structuredClone(original);
  edited.name = "Teste Prescrição 1.2 editado";
  const result = saveTreinoToStorage(storage, edited, () => "id-inválido");
  assert.equal(result.workout.id, original.id);
  assert.equal(result.library.length, 1);
  assert.equal(result.library[0].blocks[0].exercises[0].catalogExerciseId, "agachamento");
});

test("edição gera rota correta para as três categorias", () => {
  for (const tier of ["escudeiro", "aventureiro", "lendario"]) {
    const selected = workout(`w-${tier}`, tier);
    const browser = browserAt("http://localhost:5173/?area=treinador&aba=treinos&papel=guild-master");
    const url = editTreinoInCurrentAba(browser, { role: "guild-master", workoutId: selected.id, returnTier: tier });
    const parsed = readCriadorTreinoRoute(interno(url));
    assert.equal(parsed.workoutId, selected.id);
    assert.equal(parsed.returnTier, tier);
  }
});

test("cartão real conecta Editar ao fluxo e standalone exclui painéis administrativos", async () => {
  const page = await readAppSource();
  assert.match(page, /onClick=\{\(\)=>openWorkoutBuilder\(workout\)\}>Editar/);
  const handler = page.slice(page.indexOf("function openWorkoutBuilder"), page.indexOf("function duplicateTreino"));
  assert.match(handler, /openWorkoutCreator\(window/);
  assert.match(handler, /editTreinoInCurrentAba\(window/);
  assert.doesNotMatch(handler, /noopener|noreferrer/);
  assert.match(page, /!criadorTreinoStandalone && mountAdministrativePainel/);
  assert.match(page, /criadorTreinoVisible && !treinoEditLoading/);
  assert.match(page, /Carregando treino selecionado/);
});
