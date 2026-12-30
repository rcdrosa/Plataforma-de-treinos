// Ensaio de ponta a ponta do segundo lote (F1, F2, F4), numa CÓPIA de dados de demonstração e com dois computadores
// na nuvem falsa (sem rede, sem Supabase real):
//   1. dados antigos guardados pelo nome "Luiza" com duas Luizas cadastradas -> ficam em pendentesPorNome;
//   2. o professor administrador atribui o plano a uma Luiza (que já tinha plano: escolhe trocar) e a frequência e o
//      histórico à outra; o outro computador recebe tudo pela sincronização normal;
//   3. "Excluir de vez" de um aluno arquivado é interrompido no meio e repetido: mesmo número, nada repetido;
//   4. a nuvem passa a exigir uma versão maior que a do app: o app para de gravar.
import test from "node:test";
import assert from "node:assert/strict";
import { lerDocumentoPorAluno, PENDENTES_POR_NOME } from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { atribuirPendenteGuardado, listarPendentes } from "../src/funcionalidades/alunos/pendentes-por-nome.mjs";
import { excluirAlunoDeVezConfirmado } from "../src/funcionalidades/alunos/arquivo-aluno.mjs";
import { createCloudSync, historicoRow } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { VERSAO_DADOS_APP, VERSAO_MINIMA_KEY, conferirVersaoMinimaGuardada, esquecerVersaoDesatualizadaParaTeste, garantirVersaoMinima } from "../src/compartilhado/armazenamento/versao-minima.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos", PLANOS = "terra-planos-ciclo", FREQUENCIA = "terra-registro-frequencia", HISTORICO = "terra-historico-treinos";
const DOCS_POR_ALUNO = [PLANOS, FREQUENCIA, HISTORICO, "terra-exercicios-substituicoes", "terra-exercicios-cargas"];
const noTimers = { set: () => 0, clear: () => {} };
const demo = (id, name, extra = {}) => ({ id, name, role: "practitioner", className: "Aprendiz", level: 1, initials: name.slice(0, 2).toUpperCase(), color: "moss", pin: "1234", active: true, quarantined: false, avatarVariant: "a", ...extra });
const ana = demo("practitioner-ana", "Ana"), luiza1 = demo("practitioner-luiza-1", "Luiza", { nickname: "Lu" }), luiza2 = demo("practitioner-luiza-2", "Luiza", { nickname: "Lulu" });
const carlos = demo("practitioner-carlos", "Carlos", { active: false, quarantined: true });
const planoAntigo = { totalCycles: 3, workoutIds: ["w-a"], completed: [{ workout: "A", workoutId: "w-a", date: "2026-03-02" }], assignedAt: "2026-03-01", updatedAt: "2026-03-01" };
const planoDaLuiza2 = { totalCycles: 5, workoutIds: ["w-b"], completed: [], assignedAt: "2026-10-01", updatedAt: "2026-10-01" };
const treino = (id, studentId, studentName, date) => ({ id, studentId, studentName, date, completedAt: `${date}T10:00:00.000Z`, workoutId: "w-a", workoutName: "Treino A", letter: "A" });

async function computador(cloud, { versaoApp = VERSAO_DADOS_APP } = {}) {
  const raw = memoryStorage();
  const engine = createCloudSync({ storage: raw, remote: cloud.remote, timers: noTimers, versaoApp });
  const hidratou = await engine.hydrate();
  const app = { getItem: raw.getItem, setItem: (k, v) => { raw.setItem(k, v); engine.markDirty(k); }, removeItem: (k) => { raw.removeItem(k); engine.markDirty(k); } };
  return { raw, engine, app, hidratou, json: (k) => JSON.parse(raw.getItem(k)), confirmar: (k) => engine.confirmarEnvio(k) };
}
/** O que o app faz ao abrir: grava a versão mínima e migra os documentos por aluno (nome -> id). */
function abrirApp(pc) {
  garantirVersaoMinima(pc.app);
  for (const chave of DOCS_POR_ALUNO) lerDocumentoPorAluno(pc.app, chave);
}

test("ensaio do segundo lote: duas Luizas, atribuição com plano existente, exclusão interrompida e versão mínima", async () => {
  esquecerVersaoDesatualizadaParaTeste();
  const alunos = [ana, luiza1, luiza2, carlos];
  const historicoAntigo = [treino("h-luiza", "Luiza", "Luiza", "2026-03-02"), treino("h-carlos", carlos.id, "Carlos", "2026-03-03")];
  const cloud = fakeCloud({
    docs: {
      [ALUNOS]: alunos,
      [PLANOS]: { Luiza: planoAntigo, [luiza2.id]: planoDaLuiza2 },
      [FREQUENCIA]: { Luiza: ["2026-03-02", "2026-03-09"], [carlos.id]: ["2026-03-03"] },
    },
    history: historicoAntigo.map((e) => historicoRow(e.studentId === carlos.id ? carlos.id : "Luiza", e, alunos)),
  });

  // 1. dois computadores abrem; o nome "Luiza" é de duas alunas: os dados antigos ficam guardados pelo nome
  const a = await computador(cloud), b = await computador(cloud);
  abrirApp(a); abrirApp(b);
  await a.engine.flush(); await b.engine.flush(); await a.engine.refresh();
  const grupos = listarPendentes(a.app).filter((g) => !g.descartado);
  assert.deepEqual(grupos.map((g) => `${g.chaveDocumento}:${g.nome}:${g.registros}`).sort(),
    [`${FREQUENCIA}:Luiza:2`, `${HISTORICO}:Luiza:1`, `${PLANOS}:Luiza:1`].sort());

  // 2. plano -> Luiza 2 (já tem plano: sem escolha, conflito; escolhe trocar e o dela fica guardado com o motivo)
  assert.equal(atribuirPendenteGuardado(a.app, PLANOS, "Luiza", luiza2.id).motivo, "conflito-plano");
  assert.equal(atribuirPendenteGuardado(a.app, PLANOS, "Luiza", luiza2.id, { escolhaPlano: "trocar", agora: "2026-12-17T10:00:00.000Z" }).aplicado, true);
  //    frequência e histórico -> Luiza 1
  assert.equal(atribuirPendenteGuardado(a.app, FREQUENCIA, "Luiza", luiza1.id).aplicado, true);
  assert.equal(atribuirPendenteGuardado(a.app, HISTORICO, "Luiza", luiza1.id).aplicado, true);
  await a.engine.flush();

  const planos = a.json(PLANOS);
  assert.deepEqual(planos[luiza2.id], planoAntigo, "Luiza 2 ficou com o plano guardado pelo nome");
  const guardados = Object.values(planos[PENDENTES_POR_NOME] || {});
  assert.equal(guardados.length, 1);
  assert.equal(guardados[0].motivo, "plano-do-aluno-substituido");
  assert.deepEqual(guardados[0].valor, planoDaLuiza2, "o plano que ela tinha não se perdeu");
  assert.deepEqual(a.json(FREQUENCIA)[luiza1.id], ["2026-03-02", "2026-03-09"]);
  assert.deepEqual(a.json(HISTORICO)[luiza1.id].map((e) => e.id), ["h-luiza"]);
  assert.equal(cloud.state.history.get("h-luiza").practitioner_id, luiza1.id, "a linha da nuvem diz a Luiza certa");

  //    o outro computador recebe tudo pela sincronização normal
  await b.engine.refresh();
  assert.deepEqual(b.json(PLANOS)[luiza2.id], planoAntigo);
  assert.deepEqual(b.json(FREQUENCIA)[luiza1.id], ["2026-03-02", "2026-03-09"]);
  assert.deepEqual(b.json(HISTORICO)[luiza1.id].map((e) => e.id), ["h-luiza"]);
  assert.equal(listarPendentes(b.app).filter((g) => g.chaveDocumento === HISTORICO || g.chaveDocumento === FREQUENCIA).length, 0, "nada pendente no outro computador");

  // 3. Excluir de vez o Carlos (arquivado) no computador B: a gravação do histórico falha no meio
  let falhar = true;
  const quebradico = { ...b.app, setItem: (k, v) => { if (falhar && k === HISTORICO) { falhar = false; throw new Error("QuotaExceededError"); } b.app.setItem(k, v); } };
  await assert.rejects(excluirAlunoDeVezConfirmado({ storage: quebradico, alunoId: carlos.id, agora: "2026-12-17T11:00:00.000Z", confirmar: b.confirmar }));
  assert.equal(b.json(ALUNOS).find((x) => x.id === carlos.id).name, "Carlos", "parou antes de anonimizar a lista");
  assert.equal(cloud.state.docs.get(ALUNOS).value.find((x) => x.id === carlos.id).removedNumberReserved, 1, "a reserva confirmada ficou na nuvem");
  //    o computador A recebe a reserva: o número 1 não fica livre para ele
  await a.engine.refresh();
  assert.equal(a.json(ALUNOS).find((x) => x.id === carlos.id).removedNumberReserved, 1);
  //    repetir no B termina com o mesmo número
  const fim = await excluirAlunoDeVezConfirmado({ storage: b.app, alunoId: carlos.id, agora: "2026-12-17T11:05:00.000Z", confirmar: b.confirmar });
  assert.equal(fim.aplicado, true);
  assert.equal(fim.confirmado, true);
  assert.equal(fim.rotulo, "Aluno removido 001");
  await b.engine.flush();
  const listaNuvem = cloud.state.docs.get(ALUNOS).value;
  assert.deepEqual(listaNuvem.filter((x) => /^Aluno removido/.test(x.name)).map((x) => x.name), ["Aluno removido 001"], "um número só");
  assert.equal(cloud.state.history.get("h-carlos").practitioner_name, "Aluno removido 001", "o nome saiu também da linha da nuvem");
  assert.equal(JSON.stringify([...cloud.state.history.values()]).includes("Carlos"), false);
  assert.equal(JSON.stringify(listaNuvem).includes("Carlos"), false);

  // 4. a nuvem passa a exigir a versão seguinte (um computador com o site ainda mais novo abriu); este app é a atual (VERSAO_DADOS_APP)
  const MAIS_NOVA = VERSAO_DADOS_APP + 1;
  const novo = await computador(cloud, { versaoApp: MAIS_NOVA });
  assert.equal(garantirVersaoMinima(novo.app, MAIS_NOVA), "gravou");
  await novo.engine.flush();
  assert.deepEqual(cloud.state.docs.get(VERSAO_MINIMA_KEY).value, { versao: MAIS_NOVA });
  esquecerVersaoDesatualizadaParaTeste();
  const antesDoA = JSON.stringify(cloud.state.docs.get(ALUNOS).value);
  a.app.setItem(ALUNOS, JSON.stringify(a.json(ALUNOS).map((x) => (x.id === ana.id ? { ...x, nickname: "Aninha" } : x))));
  await a.engine.flush();
  assert.equal(a.engine.status().state, "outdated", "o app antigo para");
  assert.equal(JSON.stringify(cloud.state.docs.get(ALUNOS).value), antesDoA, "nada do app antigo subiu");
  //    e um computador antigo que abre agora não grava nada
  const tardio = await computador(cloud);
  assert.equal(tardio.hidratou.status, "outdated");
  assert.equal(tardio.raw.dump ? Object.keys(tardio.raw.dump()).length : 0, 0, "nada gravado neste navegador");
  //    o portão, num navegador que já guardou a versão 4, marca desatualizado sem gravar
  esquecerVersaoDesatualizadaParaTeste();
  assert.equal(conferirVersaoMinimaGuardada(memoryStorage({ [VERSAO_MINIMA_KEY]: JSON.stringify({ versao: 3 }) }), 2), "desatualizada");
  esquecerVersaoDesatualizadaParaTeste();
});
