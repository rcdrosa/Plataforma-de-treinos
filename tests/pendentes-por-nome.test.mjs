// F1 (segundo lote regras-ricardo-lgpd): os dados antigos guardados pelo NOME que ficaram em pendentesPorNome
// (nome de dois alunos, ou de nenhum) aparecem para o professor administrador, que escolhe o aluno certo
// ("Atribuir a este aluno") ou descarta. Atribuir usa o MESMO caminho da migração de chave-aluno.mjs, nunca
// sobrescreve o que o aluno já tem (plano em conflito: o professor escolhe, e o descartado fica guardado com o
// motivo) e sobe pela sincronização normal.
import test from "node:test";
import assert from "node:assert/strict";
import {
  atribuirPendente,
  atribuirPendenteGuardado,
  descartarPendenteGuardado,
  FRASE_DESCARTE_PENDENTE,
  listarPendentes,
} from "../src/funcionalidades/alunos/pendentes-por-nome.mjs";
import { migrarDocumentoPorAluno, PENDENTES_POR_NOME } from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { createCloudSync } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const PLANOS = "terra-planos-ciclo";
const FREQUENCIA = "terra-registro-frequencia";
const HISTORICO = "terra-historico-treinos";
const TROCAS = "terra-exercicios-substituicoes";
const CARGAS = "terra-exercicios-cargas";
const aluno = (id, name, extra = {}) => ({ id, name, role: "practitioner", className: "Aprendiz", level: 1, initials: "LU", color: "moss", pin: "1234", active: true, quarantined: false, avatarVariant: "a", ...extra });
const luiza1 = aluno("practitioner-luiza-1", "Luiza", { nickname: "Lu" });
const luiza2 = aluno("practitioner-luiza-2", "Luiza", { nickname: "Lulu" });
const ana = aluno("practitioner-ana", "Ana");
const registro = (id, data, nome = "Luiza") => ({ id, studentId: nome, studentName: nome, date: data, completedAt: `${data}T10:00:00.000Z`, workoutId: "w1", workoutName: "Treino A", letter: "A" });
const planoAntigo = { totalCycles: 4, workoutIds: ["w1", "w2"], completed: [{ workout: "A", workoutId: "w1", date: "2026-03-02" }], assignedAt: "2026-03-01", updatedAt: "2026-03-01T09:00:00.000Z" };
const planoDaAna = { totalCycles: 6, workoutIds: ["w3"], completed: [], assignedAt: "2026-11-01", updatedAt: "2026-11-01T09:00:00.000Z" };

function guardado() {
  return {
    "terra-alunos": JSON.stringify([luiza1, luiza2, ana]),
    [PLANOS]: JSON.stringify({ [ana.id]: planoDaAna, [PENDENTES_POR_NOME]: { Luiza: planoAntigo } }),
    [FREQUENCIA]: JSON.stringify({ [luiza1.id]: ["2026-11-03"], [PENDENTES_POR_NOME]: { Luiza: ["2026-03-02", "2026-03-04", "2026-03-09"] } }),
    [HISTORICO]: JSON.stringify({ [PENDENTES_POR_NOME]: { Luiza: [registro("h1", "2026-03-02"), registro("h2", "2026-03-04")] } }),
    [TROCAS]: JSON.stringify({ [PENDENTES_POR_NOME]: { "Fulano Sumido": [{ id: "t1", workoutId: "w1", exerciseId: "e1", previousName: "Agachamento", replacementName: "Leg press", changedAt: "2026-02-10" }] } }),
    [CARGAS]: JSON.stringify({ [PENDENTES_POR_NOME]: { Luiza: { e1: [{ load: "20 kg", date: "2026-03-02" }, { load: "22 kg", date: "2026-03-04" }] } } }),
  };
}
const lido = (storage, chave) => JSON.parse(storage.getItem(chave));

test("lista: um grupo por documento e nome guardado, com tipo, quantidade e intervalo de datas", () => {
  const storage = memoryStorage(guardado());
  const armadilha = armarNavegador();
  let grupos;
  try { grupos = listarPendentes(storage); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, [], "regra de negócio não toca no navegador");
  const resumo = grupos.map(({ chaveDocumento, nome, tipo, registros, inicio, fim }) => ({ chaveDocumento, nome, tipo, registros, inicio, fim }));
  assert.deepEqual(resumo, [
    { chaveDocumento: PLANOS, nome: "Luiza", tipo: "Plano de treino", registros: 1, inicio: "2026-03-01", fim: "2026-03-02" },
    { chaveDocumento: FREQUENCIA, nome: "Luiza", tipo: "Frequência", registros: 3, inicio: "2026-03-02", fim: "2026-03-09" },
    { chaveDocumento: HISTORICO, nome: "Luiza", tipo: "Histórico de treinos", registros: 2, inicio: "2026-03-02", fim: "2026-03-04" },
    { chaveDocumento: TROCAS, nome: "Fulano Sumido", tipo: "Trocas de exercício", registros: 1, inicio: "2026-02-10", fim: "2026-02-10" },
    { chaveDocumento: CARGAS, nome: "Luiza", tipo: "Cargas", registros: 2, inicio: "2026-03-02", fim: "2026-03-04" },
  ]);
  assert.deepEqual(listarPendentes(memoryStorage({ "terra-alunos": JSON.stringify([ana]) })), [], "sem pendentes: nada (a seção nem aparece)");
});

test("atribuir usa o mesmo caminho da migração: o resultado é o que a migração daria se o nome fosse só deste aluno", () => {
  const documento = { [luiza1.id]: ["2026-11-03"], [PENDENTES_POR_NOME]: { Luiza: ["2026-03-02", "2026-11-03"], Outro: ["2026-01-01"] } };
  const armadilha = armarNavegador();
  let r;
  try { r = atribuirPendente(FREQUENCIA, documento, "Luiza", luiza1.id, [luiza1, luiza2, ana]); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  const comoMigracao = migrarDocumentoPorAluno(FREQUENCIA, { [luiza1.id]: ["2026-11-03"], Luiza: ["2026-03-02", "2026-11-03"], [PENDENTES_POR_NOME]: { Outro: ["2026-01-01"] } }, [luiza1, ana]).documento;
  assert.equal(r.aplicado, true);
  assert.deepEqual(r.documento, comoMigracao);
  assert.deepEqual(r.documento[luiza1.id], ["2026-03-02", "2026-11-03"], "junta sem repetir e sem perder a data que a aluna já tinha");
  assert.deepEqual(r.documento[PENDENTES_POR_NOME], { Outro: ["2026-01-01"] }, "os outros pendentes ficam");
});

test("atribuir os pendentes das duas Luizas, cada um a uma Luiza diferente, pelo armazenamento", () => {
  const storage = memoryStorage(guardado());
  assert.equal(atribuirPendenteGuardado(storage, FREQUENCIA, "Luiza", luiza1.id).aplicado, true);
  assert.equal(atribuirPendenteGuardado(storage, HISTORICO, "Luiza", luiza2.id).aplicado, true);
  assert.equal(atribuirPendenteGuardado(storage, CARGAS, "Luiza", luiza2.id).aplicado, true);
  assert.equal(atribuirPendenteGuardado(storage, PLANOS, "Luiza", luiza2.id).aplicado, true, "Luiza 2 não tinha plano: recebe");
  assert.deepEqual(lido(storage, FREQUENCIA), { [luiza1.id]: ["2026-03-02", "2026-03-04", "2026-03-09", "2026-11-03"] });
  const historico = lido(storage, HISTORICO);
  assert.deepEqual(historico[luiza2.id].map((item) => [item.id, item.studentId, item.studentName]), [["h1", luiza2.id, "Luiza"], ["h2", luiza2.id, "Luiza"]]);
  assert.equal(PENDENTES_POR_NOME in historico, false, "sem pendentes, o campo sai");
  assert.deepEqual(lido(storage, CARGAS)[luiza2.id].e1.length, 2);
  assert.deepEqual(lido(storage, PLANOS)[luiza2.id], planoAntigo);
  assert.deepEqual(listarPendentes(storage).map((grupo) => grupo.nome), ["Fulano Sumido"], "só sobra o do aluno que não existe");
});

test("plano em conflito: nada muda sem escolha; 'manter' guarda o pendente com o motivo; 'trocar' guarda o da aluna com o motivo", () => {
  const conflito = memoryStorage(guardado());
  const textoAntes = conflito.getItem(PLANOS);
  const semEscolha = atribuirPendenteGuardado(conflito, PLANOS, "Luiza", ana.id);
  assert.equal(semEscolha.aplicado, false);
  assert.equal(semEscolha.motivo, "conflito-plano");
  assert.deepEqual(semEscolha.planoAtual, planoDaAna);
  assert.equal(conflito.getItem(PLANOS), textoAntes, "sem escolha não grava nada");

  const manter = memoryStorage(guardado());
  assert.equal(atribuirPendenteGuardado(manter, PLANOS, "Luiza", ana.id, { escolhaPlano: "manter", agora: "2026-12-17T10:00:00.000Z" }).aplicado, true);
  const docManter = lido(manter, PLANOS);
  assert.deepEqual(docManter[ana.id], planoDaAna, "o plano da aluna fica");
  const [chaveManter, guardadoManter] = Object.entries(docManter[PENDENTES_POR_NOME])[0];
  assert.equal(Object.keys(docManter[PENDENTES_POR_NOME]).length, 1);
  assert.notEqual(chaveManter, "Luiza");
  assert.deepEqual(guardadoManter, { motivo: "plano-do-aluno-mantido", nome: "Luiza", alunoId: ana.id, em: "2026-12-17T10:00:00.000Z", valor: planoAntigo });
  const listadoManter = listarPendentes(manter).find((grupo) => grupo.chaveDocumento === PLANOS);
  assert.equal(listadoManter.nome, "Luiza");
  assert.equal(listadoManter.descartado.motivo, "plano-do-aluno-mantido", "continua na lista, com o motivo, para descartar de vez se quiser");

  const trocar = memoryStorage(guardado());
  assert.equal(atribuirPendenteGuardado(trocar, PLANOS, "Luiza", ana.id, { escolhaPlano: "trocar", agora: "2026-12-17T10:00:00.000Z" }).aplicado, true);
  const docTrocar = lido(trocar, PLANOS);
  assert.deepEqual(docTrocar[ana.id], planoAntigo, "a aluna passa a ter o plano guardado");
  const guardadoTrocar = Object.values(docTrocar[PENDENTES_POR_NOME]);
  assert.deepEqual(guardadoTrocar, [{ motivo: "plano-do-aluno-substituido", nome: "Ana", alunoId: ana.id, em: "2026-12-17T10:00:00.000Z", valor: planoDaAna }], "o plano que ela tinha fica guardado, com o motivo");
});

test("só para aluno cadastrado e não excluído; descartar exige a frase e tira só aquele grupo", () => {
  const storage = memoryStorage({ ...guardado(), "terra-alunos": JSON.stringify([luiza1, luiza2, ana, aluno("practitioner-x", "Aluno removido 001", { removedNumber: 1, active: false, quarantined: true })]) });
  assert.equal(atribuirPendenteGuardado(storage, FREQUENCIA, "Luiza", "practitioner-nao-existe").motivo, "aluno-invalido");
  assert.equal(atribuirPendenteGuardado(storage, FREQUENCIA, "Luiza", "practitioner-x").motivo, "aluno-invalido");
  assert.equal(atribuirPendenteGuardado(storage, FREQUENCIA, "Ninguém", luiza1.id).motivo, "nao-encontrado");
  assert.equal(FRASE_DESCARTE_PENDENTE, "descartar dados");
  assert.equal(descartarPendenteGuardado(storage, TROCAS, "Fulano Sumido", "descartar").aplicado, false, "frase errada não descarta");
  assert.ok(lido(storage, TROCAS)[PENDENTES_POR_NOME]);
  assert.equal(descartarPendenteGuardado(storage, TROCAS, "Fulano Sumido", "descartar dados").aplicado, true);
  assert.deepEqual(lido(storage, TROCAS), {});
  assert.ok(lido(storage, FREQUENCIA)[PENDENTES_POR_NOME].Luiza, "outros documentos não mudam");
});

test("na nuvem: o histórico atribuído num computador sai dos pendentes do outro e vai para a aluna certa", async () => {
  const noTimers = { set: () => 0, clear: () => {} };
  const pendentes = { [PENDENTES_POR_NOME]: { Luiza: [registro("h1", "2026-03-02"), registro("h2", "2026-03-04")] } };
  const historicoRow = (entry) => ({ id: entry.id, practitioner_id: null, practitioner_name: "Luiza", workout_id: "w1", workout_name: "Treino A", letter: "A", completed_date: entry.date, completed_at: entry.completedAt, entry, deleted_at: null });
  const cloud = fakeCloud({ docs: { "terra-alunos": [luiza1, luiza2, ana] }, history: pendentes[PENDENTES_POR_NOME].Luiza.map(historicoRow) });
  const maquina = async () => {
    const raw = memoryStorage({ [HISTORICO]: JSON.stringify(pendentes) });
    const engine = createCloudSync({ storage: raw, remote: cloud.remote, timers: noTimers });
    await engine.hydrate();
    const app = { getItem: raw.getItem, setItem: (k, v) => { raw.setItem(k, v); engine.markDirty(k); }, removeItem: raw.removeItem };
    return { raw, engine, app };
  };
  const a = await maquina(), b = await maquina();
  assert.equal(atribuirPendenteGuardado(a.app, HISTORICO, "Luiza", luiza2.id).aplicado, true);
  await a.engine.flush();
  const naNuvem = [...cloud.state.history.values()];
  assert.deepEqual(naNuvem.map((row) => [row.id, row.practitioner_id, row.deleted_at]), [["h1", luiza2.id, null], ["h2", luiza2.id, null]], "sobe pela sincronização normal, sem apagar nada");
  await b.engine.refresh();
  const noB = lido(b.raw, HISTORICO);
  assert.deepEqual((noB[luiza2.id] || []).map((item) => item.id), ["h1", "h2"]);
  assert.equal(PENDENTES_POR_NOME in noB && noB[PENDENTES_POR_NOME].Luiza?.length > 0, false, "no outro computador o registro não fica pendente");
});

test("descartar histórico pendente: a nuvem marca as linhas como removidas (nada é apagado de verdade)", async () => {
  const noTimers = { set: () => 0, clear: () => {} };
  const lista = [registro("h1", "2026-03-02")];
  const cloud = fakeCloud({ docs: { "terra-alunos": [luiza1, luiza2] }, history: [{ id: "h1", practitioner_id: null, practitioner_name: "Luiza", workout_id: "w1", workout_name: "Treino A", letter: "A", completed_date: "2026-03-02", completed_at: lista[0].completedAt, entry: lista[0], deleted_at: null }] });
  const raw = memoryStorage({ [HISTORICO]: JSON.stringify({ [PENDENTES_POR_NOME]: { Luiza: lista } }) });
  const engine = createCloudSync({ storage: raw, remote: cloud.remote, timers: noTimers });
  await engine.hydrate();
  const app = { getItem: raw.getItem, setItem: (k, v) => { raw.setItem(k, v); engine.markDirty(k); }, removeItem: raw.removeItem };
  assert.equal(descartarPendenteGuardado(app, HISTORICO, "Luiza", "descartar dados").aplicado, true);
  await engine.flush();
  assert.ok(cloud.state.history.get("h1").deleted_at, "linha marcada como removida");
  assert.ok(cloud.state.history.has("h1"), "a linha continua no banco");
});

// Revisão cega do segundo lote: um registro antigo do grupo que JÁ trazia o id de outro aluno ficava no grupo do
// aluno escolhido aqui, mas subia para a nuvem com o id do outro; nos outros computadores continuava pendente, e um
// "Descartar" lá apagava o registro para todos. Agora ele vai para o aluno do próprio id, ao atribuir e ao descartar.
test("registro do grupo com id de outro aluno: vai para esse aluno, nunca para o escolhido nem para o descarte", () => {
  const comId = { ...registro("h2", "2026-03-04"), studentId: luiza1.id };
  const inicial = { [HISTORICO]: JSON.stringify({ [PENDENTES_POR_NOME]: { Luiza: [registro("h1", "2026-03-03"), comId] } }), "terra-alunos": JSON.stringify([luiza1, luiza2]) };

  const s = memoryStorage(inicial);
  assert.equal(atribuirPendenteGuardado(s, HISTORICO, "Luiza", luiza2.id).aplicado, true);
  const doc = JSON.parse(s.getItem(HISTORICO));
  assert.deepEqual(doc[luiza2.id].map((r) => r.id), ["h1"], "só o registro sem id vai para a Luiza escolhida");
  assert.deepEqual(doc[luiza1.id].map((r) => r.id), ["h2"], "o registro com o id da outra Luiza fica com ela");
  assert.equal(doc[PENDENTES_POR_NOME], undefined);

  const d = memoryStorage(inicial);
  assert.equal(descartarPendenteGuardado(d, HISTORICO, "Luiza", FRASE_DESCARTE_PENDENTE).aplicado, true);
  const depois = JSON.parse(d.getItem(HISTORICO));
  assert.deepEqual(depois[luiza1.id].map((r) => r.id), ["h2"], "descartar não apaga o registro que tem dono");
  assert.equal(depois[PENDENTES_POR_NOME], undefined, "o resto do grupo foi descartado");
});
