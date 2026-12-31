// A2 (M-20261230-02): reancoragem EXPLÍCITA da ativação das conquistas (função pura, sem tela). Âncora ausente:
// reancora na conclusão mais antiga que existe, sem conceder nada, sem inventário, sem XP. Âncora presente: recusa.
// A avaliação AUTOMÁTICA continua falhando fechada (tests/ativacao-conquistas-reais.test.mjs, sem alteração).
import assert from "node:assert/strict";
import test from "node:test";
import { CONQUISTA_DEFINITION_IDS, INITIAL_CATALOGO_CONQUISTAS } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { INVENTARIO_CONQUISTAS_STORAGE_KEY } from "../src/funcionalidades/gamificacao/inventario-conquistas.mjs";
import { REAL_ATIVACOES_CONQUISTA_STORAGE_KEY, processRealConclusaoConquista, readRealAtivacaoConquista } from "../src/funcionalidades/gamificacao/persistencia-conquistas-reais.mjs";
import { reancorarAtivacaoConquistas } from "../src/funcionalidades/gamificacao/reancorar-ativacao-conquistas.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const ALUNO = "practitioner-joy-teste";
const perfil = { id: ALUNO, name: "Joy Teste", role: "practitioner", active: true, quarantined: false, isTestData: false, className: "Forjador", pin: "0000" };
const registro = (id, date, hora = "12:00:00") => ({ id, studentId: ALUNO, studentName: perfil.name, date, completedAt: `${date}T${hora}-03:00`, workoutId: "workout-a", workoutName: "Treino A", workoutTier: "escudeiro", letter: "A", sequence: "A", cycleNumber: 1, cyclePosition: 0, prescriptionAssignedAt: date, xpGranted: 200, blocks: [] });
const ativacaoDe = (entryId, date) => ({ schemaVersion: 1, activations: [{ schemaVersion: 1, practitionerId: ALUNO, activationCivilDate: date, activationWorkoutEntryId: entryId, createdAt: `${date}T15:00:00.000Z` }, { schemaVersion: 1, practitionerId: "practitioner-outro", activationCivilDate: "2026-12-01", activationWorkoutEntryId: "outro-1", createdAt: "2026-12-01T15:00:00.000Z" }] });
const XP_KEY = "terra-xp-recompensas-v1";
function memoria(inicial) {
  const valores = new Map(Object.entries(inicial)), gravacoes = [];
  return { gravacoes, getItem: (k) => (valores.has(k) ? valores.get(k) : null), setItem: (k, v) => { gravacoes.push(k); valores.set(k, String(v)); }, removeItem: (k) => { valores.delete(k); }, dump: () => Object.fromEntries(valores) };
}
const catalogoEmUm = () => { const c = structuredClone(INITIAL_CATALOGO_CONQUISTAS), d = c.definitions.find((x) => x.id === CONQUISTA_DEFINITION_IDS.completedWorkouts); d.milestones[0].value = 1; d.milestones[0].label = "1"; d.milestones[0].presentationValue = 1; return c; };

// a Joy hoje: a âncora é a conclusão de 27/12 20:33 (sumiu); restam as de 29/12 e 30/12
const r29 = registro("session-29", "2026-12-29"), r30 = registro("session-30", "2026-12-30");
const estadoJoy = () => memoria({
  "terra-historico-treinos": JSON.stringify({ [ALUNO]: [r29, r30] }),
  [REAL_ATIVACOES_CONQUISTA_STORAGE_KEY]: JSON.stringify(ativacaoDe("session-1798403576698-fsfxt", "2026-12-27")),
  [INVENTARIO_CONQUISTAS_STORAGE_KEY]: JSON.stringify({ schemaVersion: 1, inventories: [] }),
  [XP_KEY]: JSON.stringify({ schemaVersion: 1, profiles: [] }),
});

test("âncora ausente: sem gravar, só mostra o que mudaria; nada é gravado", () => {
  const storage = estadoJoy(), antes = storage.dump();
  const plano = reancorarAtivacaoConquistas(storage, ALUNO, "session-29");
  assert.equal(plano.aplicavel, true);
  assert.equal(plano.gravou, false);
  assert.deepEqual(plano.antes, { activationWorkoutEntryId: "session-1798403576698-fsfxt", activationCivilDate: "2026-12-27" });
  assert.deepEqual(plano.depois, { activationWorkoutEntryId: "session-29", activationCivilDate: "2026-12-29" });
  assert.deepEqual(storage.dump(), antes);
  assert.deepEqual(storage.gravacoes, []);
});

test("âncora ausente: com gravar, troca só a âncora deste aluno, guarda a antiga e não concede nada (inventário, XP, histórico intactos)", () => {
  const storage = estadoJoy(), antes = storage.dump();
  const feito = reancorarAtivacaoConquistas(storage, ALUNO, "session-29", { gravar: true, now: () => "2026-12-31T12:00:00.000Z" });
  assert.equal(feito.gravou, true);
  assert.deepEqual(storage.gravacoes, [REAL_ATIVACOES_CONQUISTA_STORAGE_KEY], "só a ativação é gravada");
  const depois = storage.dump();
  for (const chave of ["terra-historico-treinos", INVENTARIO_CONQUISTAS_STORAGE_KEY, XP_KEY]) assert.equal(depois[chave], antes[chave], `${chave} intacto`);
  const lida = readRealAtivacaoConquista(storage, ALUNO);
  assert.equal(lida.compatible, true, "o documento continua legível pelo leitor de sempre");
  assert.equal(lida.activation.activationWorkoutEntryId, "session-29");
  assert.equal(lida.activation.activationCivilDate, "2026-12-29");
  assert.deepEqual(lida.activation.reanchoredFrom, { activationWorkoutEntryId: "session-1798403576698-fsfxt", activationCivilDate: "2026-12-27", createdAt: "2026-12-27T15:00:00.000Z" });
  assert.equal(readRealAtivacaoConquista(storage, "practitioner-outro").activation.activationWorkoutEntryId, "outro-1", "outro aluno intacto");
  // a avaliação automática da conclusão seguinte passa a contar a partir de 29/12 (sem as de 27/12)
  const r31 = registro("session-31", "2026-12-31");
  const historico = { [ALUNO]: [r29, r30, r31] };
  const resultado = processRealConclusaoConquista({ storage, profile: perfil, access: { role: "practitioner", authenticated: true, sessionPractitionerId: ALUNO, targetPractitionerId: ALUNO }, completionResult: { applied: true, entry: r31, workoutHistory: historico }, history: historico, catalog: catalogoEmUm(), exerciseCatalog: [], now: () => "2026-12-31T15:00:00.000Z" });
  assert.equal(resultado.processed, true);
  assert.deepEqual([...new Set(resultado.inventory.items.map((item) => item.source?.recordId).filter(Boolean))].every((id) => ["session-29", "session-30", "session-31"].includes(id)), true);
});

test("âncora presente: recusa e não grava", () => {
  const storage = memoria({ "terra-historico-treinos": JSON.stringify({ [ALUNO]: [r29, r30] }), [REAL_ATIVACOES_CONQUISTA_STORAGE_KEY]: JSON.stringify(ativacaoDe("session-30", "2026-12-30")) });
  assert.deepEqual(reancorarAtivacaoConquistas(storage, ALUNO, "session-29", { gravar: true }), { aplicavel: false, motivo: "ancora-presente" });
  assert.deepEqual(storage.gravacoes, []);
});

test("recusa quando a entrada confirmada não é a conclusão mais antiga, quando não há ativação ou não há conclusão", () => {
  const storage = estadoJoy();
  const errada = reancorarAtivacaoConquistas(storage, ALUNO, "session-30", { gravar: true });
  assert.equal(errada.motivo, "entrada-nao-e-a-mais-antiga");
  assert.deepEqual(errada.maisAntiga, { id: "session-29", date: "2026-12-29" });
  assert.equal(reancorarAtivacaoConquistas(storage, ALUNO, null, { gravar: true }).motivo, "entrada-nao-e-a-mais-antiga");
  assert.equal(reancorarAtivacaoConquistas(storage, "practitioner-sem-ativacao", "x", { gravar: true }).motivo, "sem-ativacao");
  const vazio = memoria({ "terra-historico-treinos": JSON.stringify({}), [REAL_ATIVACOES_CONQUISTA_STORAGE_KEY]: JSON.stringify(ativacaoDe("sumiu", "2026-12-27")) });
  assert.equal(reancorarAtivacaoConquistas(vazio, ALUNO, "x", { gravar: true }).motivo, "sem-conclusao");
  const ilegivel = memoria({ [REAL_ATIVACOES_CONQUISTA_STORAGE_KEY]: "{quebrado" });
  assert.equal(reancorarAtivacaoConquistas(ilegivel, ALUNO, "x", { gravar: true }).motivo, "ativacao-ilegivel");
  assert.deepEqual(storage.gravacoes, []);
  assert.deepEqual(vazio.gravacoes, []);
});

test("a avaliação automática com âncora ausente continua falhando fechada (nada concedido, nada reancorado)", () => {
  const storage = estadoJoy(), antes = storage.dump();
  const historico = { [ALUNO]: [r29, r30] };
  const resultado = processRealConclusaoConquista({ storage, profile: perfil, access: { role: "practitioner", authenticated: true, sessionPractitionerId: ALUNO, targetPractitionerId: ALUNO }, completionResult: { applied: true, entry: r30, workoutHistory: historico }, history: historico, catalog: catalogoEmUm(), exerciseCatalog: [], now: () => "2026-12-31T15:00:00.000Z" });
  assert.equal(resultado.processed, false);
  assert.equal(resultado.reason, "activation_anchor_missing");
  assert.deepEqual(storage.dump(), antes);
});

test("a reancoragem não toca no navegador (localStorage, window, document, fetch)", async () => {
  const storage = estadoJoy();
  const armadilha = armarNavegador();
  let feito;
  try { feito = reancorarAtivacaoConquistas(storage, ALUNO, "session-29", { gravar: true, now: () => "2026-12-31T12:00:00.000Z" }); }
  finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.equal(feito.gravou, true);
});
