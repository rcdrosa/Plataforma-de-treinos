// C15 (regra do Ricardo): exercício é "aposentado" (reversível) em vez de excluído. O aposentado some da lista de
// montar treinos, mas continua nos treinos antigos, nos planos e no histórico. "Excluir de vez" só para o que nunca
// foi usado (sem referência em treinos, planos, substituições, cargas ou histórico), olhando o que está GUARDADO.
import assert from "node:assert/strict";
import test from "node:test";
import { FAMILIA_CONQUISTA_IDS, catalogoComAposentados, exercicioQuarentena, permanentlyDeleteExercicio, referenciasExercicioGuardadas, restoreExercicio } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { resolveFamiliasConquistaExercicio } from "../src/funcionalidades/gamificacao/avaliador-conquistas-continuas.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const memoria = (inicial = {}) => {
  const dados = new Map(Object.entries(inicial).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  return { getItem: k => dados.has(k) ? dados.get(k) : null, setItem: (k, v) => dados.set(k, String(v)), removeItem: k => dados.delete(k) };
};
const agachamento = { id: "ex-1", name: "Agachamento goblet", laterality: "bilateral", measureType: "repetitions", achievementFamilyIds: [FAMILIA_CONQUISTA_IDS.squat] };
const remada = { id: "ex-10", name: "Remada", laterality: "bilateral", measureType: "repetitions", achievementFamilyIds: [] };

test("aposentar tira da lista de montar treinos e restaurar devolve com o mesmo id", () => {
  const aposentado = exercicioQuarentena([agachamento, remada], [], "ex-1", "2026-12-17T03:00:00.000Z");
  assert.equal(aposentado.applied, true);
  assert.deepEqual(aposentado.active.map(item => item.id), ["ex-10"]);
  assert.equal(aposentado.quarantine[0].exercise.name, "Agachamento goblet");
  const restaurado = restoreExercicio(aposentado.active, aposentado.quarantine, "ex-1");
  assert.equal(restaurado.applied, true);
  assert.deepEqual(restaurado.active.map(item => item.id).sort(), ["ex-1", "ex-10"]);
  assert.equal(restaurado.quarantine.length, 0);
});

test("referência só em dado pendente por nome (Parte B) bloqueia Excluir de vez", () => {
  const storage = memoria({ "terra-historico-treinos": { "practitioner-a": [], pendentesPorNome: { Ana: [{ id: "r1", blocks: [{ exercises: [{ id: "slot", catalogExerciseId: "ex-1", name: "Agachamento goblet" }] }] }] } } });
  assert.deepEqual(referenciasExercicioGuardadas(storage, "ex-1"), ["Registros e histórico"]);
});

test("referência só no retrato de um treino arquivado bloqueia Excluir de vez", () => {
  const storage = memoria({ "terra-treinos-arquivados-v1": { "workout-velho": { id: "workout-velho", blocks: [{ exercises: [{ id: "s", catalogExerciseId: "ex-1", name: "Agachamento goblet" }] }] } } });
  assert.deepEqual(referenciasExercicioGuardadas(storage, "ex-1"), ["Treinos arquivados"]);
});

test("referências em treinos, planos, substituições e cargas aparecem com o nome do lugar; id parecido não conta", () => {
  const storage = memoria({
    "terra-biblioteca-treinos": [{ id: "w", blocks: [{ exercises: [{ id: "s", catalogExerciseId: "ex-1" }] }] }],
    "terra-planos-ciclo": { "practitioner-a": { workoutSnapshots: { w: { blocks: [{ exercises: [{ catalogExerciseId: "ex-1" }] }] } } } },
    "terra-exercicios-substituicoes": { "practitioner-a": [{ replacementCatalogExerciseId: "ex-1" }] },
    "terra-exercicios-cargas": { "practitioner-a": { "ex-1": [{ load: "20 kg", date: "2026-12-01" }] } },
  });
  assert.deepEqual(referenciasExercicioGuardadas(storage, "ex-1"), ["Biblioteca de Treinos", "Prescrições atuais", "Adaptações individuais", "Memória de cargas"]);
  assert.deepEqual(referenciasExercicioGuardadas(storage, "ex"), []);
  assert.deepEqual(referenciasExercicioGuardadas(memoria({ "terra-exercicios-cargas": { a: { "ex-10": [] } } }), "ex-1"), []);
});

test("a regra de referências não toca no navegador", () => {
  const armadilha = armarNavegador();
  try { assert.deepEqual(referenciasExercicioGuardadas(memoria({ "terra-historico-treinos": { a: [{ catalogExerciseId: "ex-1" }] } }), "ex-1"), ["Registros e histórico"]); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
});

test("Excluir de vez sem a lista de referências é recusado (não exclui às cegas)", () => {
  const aposentados = [{ exercise: agachamento, archivedAt: "2026-12-17" }];
  assert.equal(permanentlyDeleteExercicio(aposentados, "ex-1", "excluir").applied, false);
  assert.equal(permanentlyDeleteExercicio(aposentados, "ex-1", "excluir", undefined).reason, "references-unknown");
  assert.equal(permanentlyDeleteExercicio(aposentados, "ex-1", "excluir", ["Registros e histórico"]).reason, "in-use");
  assert.equal(permanentlyDeleteExercicio(aposentados, "ex-1", "excluir", []).applied, true);
});

test("registro antigo continua achando o grupo de conquista do exercício aposentado", () => {
  const registroAntigo = { id: "slot", catalogExerciseId: "ex-1", name: "Agachamento goblet" }; // sem família congelada
  const { active, quarantine } = exercicioQuarentena([agachamento, remada], [], "ex-1", "2026-12-17T03:00:00.000Z");
  assert.equal(resolveFamiliasConquistaExercicio(registroAntigo, active).source, "unresolved");
  const catalogo = catalogoComAposentados(active, quarantine);
  assert.deepEqual(resolveFamiliasConquistaExercicio(registroAntigo, catalogo).families, [FAMILIA_CONQUISTA_IDS.squat]);
  assert.deepEqual(catalogo.map(item => item.id), ["ex-10", "ex-1"]);
  assert.deepEqual(catalogoComAposentados([agachamento], [{ exercise: agachamento }]).map(item => item.id), ["ex-1"]);
});
