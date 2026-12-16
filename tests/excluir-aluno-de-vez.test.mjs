// C12 (regras do Ricardo + LGPD): "Excluir de vez" (só de dentro dos arquivados) troca o nome por
// "Aluno removido NNN", tira apelido, PIN e vínculo com professor e mantém só treinos, cargas e frequência
// (pelo id) para estatística. Vale no estado local, nos documentos da nuvem e nos registros de histórico.
import test from "node:test";
import assert from "node:assert/strict";
import {
  alunoExcluido,
  alunosArquivados,
  excluirAlunoDeVez,
  excluirAlunoDeVezGuardado,
  proximoNumeroRemovido,
  rotuloAlunoRemovido,
} from "../src/funcionalidades/alunos/arquivo-aluno.mjs";
import { createCloudSync } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { PENDENTES_POR_NOME } from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const HISTORICO = "terra-historico-treinos";
const ana = { id: "practitioner-ana-1", name: "Ana Souza", nickname: "Aninha", role: "practitioner", className: "Aprendiz", level: 3, xpTotal: 2700, xpRewardIds: ["workout:practitioner-ana-1:h1"], initials: "AS", color: "ember", pin: "4321", active: false, quarantined: true, avatarVariant: "b" };
const bia = { id: "practitioner-bia", name: "Bia Lima", role: "practitioner", className: "Aprendiz", level: 1, initials: "BL", color: "moss", pin: "1111", active: true, quarantined: false, avatarVariant: "a" };
const caio = { id: "practitioner-caio", name: "Caio Reis", nickname: "Caião", role: "practitioner", className: "Aprendiz", level: 1, initials: "CR", color: "iron", pin: "2222", active: false, quarantined: true, avatarVariant: "a" };
const registro = (id, aluno, data) => ({ id, studentId: aluno.id, studentName: aluno.name, date: data, completedAt: `${data}T12:00:00.000Z`, workoutId: "workout-a", workoutName: "Treino A", workoutTier: "escudeiro", letter: "A", sequence: "A", cycleNumber: 1, prescriptionAssignedAt: "2026-09-01", blocks: [{ id: "b1", name: "Bloco 1", rounds: 1, exercises: [{ id: "e1", name: "Agachamento", repetitions: "10", load: "20 kg" }] }] });
const professor = { id: "counselor-1", name: "Prof. Rui", role: "counselor", roleLabel: "Professor", className: "Treinador", level: 1, initials: "PR", color: "moss", avatarSrc: "/avatars/conselheira-pro-dai.png", pin: "9999", practitionerIds: [ana.id, bia.id], active: true, quarantined: false, quarantinedAt: null };
const professorArquivado = { ...professor, id: "counselor-2", name: "Prof. Lia", practitionerIds: [], practitionerIdsArquivados: [ana.id, caio.id], active: false, quarantined: true, quarantinedAt: "2026-10-01T00:00:00.000Z" };

function dadosIniciais() {
  return {
    "terra-alunos": [ana, bia, caio],
    "terra-treinadores-v1": [professor, professorArquivado],
    [HISTORICO]: { [ana.id]: [registro("h1", ana, "2026-09-02"), registro("h2", ana, "2026-09-04")], [bia.id]: [registro("h3", bia, "2026-09-03")] },
    "terra-registro-frequencia": { [ana.id]: ["2026-09-02", "2026-09-04"], [bia.id]: ["2026-09-03"] },
    "terra-exercicios-cargas": { [ana.id]: { e1: [{ load: "20 kg", date: "2026-09-04" }] } },
    "terra-planos-ciclo": { [ana.id]: { totalCycles: 6, workoutIds: ["workout-a"], completed: [], assignedAt: "2026-09-01" }, [bia.id]: { totalCycles: 6, workoutIds: ["workout-a"], completed: [], assignedAt: "2026-09-01" } },
    "terra-exercicios-substituicoes": { [ana.id]: [{ id: "s1", workoutId: "workout-a", blockId: "b1", exerciseId: "e1", previousName: "Agachamento", replacementName: "Leg press", repetitions: "10", changedAt: "2026-09-02" }] },
  };
}
const comoTexto = (dados) => Object.fromEntries(Object.entries(dados).map(([chave, valor]) => [chave, JSON.stringify(valor)]));
const lido = (storage, chave) => JSON.parse(storage.getItem(chave));

test("NNN: três dígitos, sequencial a partir do maior já usado", () => {
  assert.equal(rotuloAlunoRemovido(1), "Aluno removido 001");
  assert.equal(rotuloAlunoRemovido(42), "Aluno removido 042");
  assert.equal(proximoNumeroRemovido([ana, bia]), 1);
  assert.equal(proximoNumeroRemovido([{ ...ana, removedNumber: 7 }, { ...caio, removedNumber: 3 }]), 8);
});

test("excluir de vez: nome, apelido, PIN e vínculo somem; treinos, cargas e frequência ficam pelo id", () => {
  const dados = { alunos: [ana, bia, caio], treinadores: [professor, professorArquivado], historico: dadosIniciais()[HISTORICO], planos: dadosIniciais()["terra-planos-ciclo"], substituicoes: dadosIniciais()["terra-exercicios-substituicoes"] };
  const antes = JSON.stringify(dados);
  const armadilha = armarNavegador();
  let r;
  try { r = excluirAlunoDeVez(dados, ana.id, "2026-12-17T10:00:00.000Z"); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, [], "regra de negócio não toca no navegador");
  assert.equal(JSON.stringify(dados), antes, "não altera o que recebeu");
  assert.equal(r.aplicado, true);
  assert.equal(r.numero, 1);
  const anonimo = r.alunos.find((item) => item.id === ana.id);
  assert.equal(anonimo.name, "Aluno removido 001");
  assert.equal("nickname" in anonimo, false, "apelido sai");
  assert.equal(anonimo.pin, "", "PIN sai");
  assert.equal(anonimo.active, false);
  assert.equal(alunoExcluido(anonimo), true);
  assert.equal(anonimo.removedAt, "2026-12-17T10:00:00.000Z");
  assert.equal(JSON.stringify(anonimo).includes("Ana"), false, "nada do nome sobra no perfil");
  assert.equal("xpRewardIds" in anonimo, false);
  assert.deepEqual(alunosArquivados(r.alunos).map((item) => item.id), [caio.id], "o excluído não fica na lista de arquivados");
  assert.deepEqual(r.alunos.find((item) => item.id === bia.id), bia, "os outros alunos não mudam");
  // vínculo com professor: some do ativo e da lista guardada do arquivado (C13)
  assert.deepEqual(r.treinadores.find((item) => item.id === professor.id).practitionerIds, [bia.id]);
  assert.deepEqual(r.treinadores.find((item) => item.id === professorArquivado.id).practitionerIdsArquivados, [caio.id]);
  // treinos ficam (mesmos ids e conteúdo), com o rótulo anônimo
  assert.deepEqual(r.historico[ana.id].map((item) => item.id), ["h1", "h2"]);
  assert.deepEqual(r.historico[ana.id].map((item) => [item.studentId, item.studentName]), [[ana.id, "Aluno removido 001"], [ana.id, "Aluno removido 001"]]);
  assert.deepEqual(r.historico[ana.id][0].blocks, dados.historico[ana.id][0].blocks);
  assert.deepEqual(r.historico[bia.id], dados.historico[bia.id]);
  // plano e trocas do aluno saem; os dos outros ficam
  assert.equal(Object.hasOwn(r.planos, ana.id), false);
  assert.equal(Object.hasOwn(r.planos, bia.id), true);
  assert.equal(Object.hasOwn(r.substituicoes, ana.id), false);
});

test("segundo excluído recebe o número seguinte; repetir não muda nada; aluno não arquivado não é excluído", () => {
  const base = { alunos: [ana, bia, caio], treinadores: [professor], historico: {}, planos: {}, substituicoes: {} };
  const primeiro = excluirAlunoDeVez(base, ana.id, "2026-12-17T10:00:00.000Z");
  const segundo = excluirAlunoDeVez({ ...base, alunos: primeiro.alunos, treinadores: primeiro.treinadores }, caio.id, "2026-12-17T11:00:00.000Z");
  assert.equal(segundo.numero, 2);
  assert.equal(segundo.alunos.find((item) => item.id === caio.id).name, "Aluno removido 002");
  assert.equal(segundo.alunos.find((item) => item.id === ana.id).name, "Aluno removido 001", "o primeiro continua com o número dele");
  const repetido = excluirAlunoDeVez({ ...base, alunos: segundo.alunos, treinadores: segundo.treinadores }, ana.id, "2026-12-18T00:00:00.000Z");
  assert.equal(repetido.aplicado, false);
  assert.equal(repetido.motivo, "ja-excluido");
  assert.equal(repetido.numero, 1);
  assert.deepEqual(repetido.alunos, segundo.alunos, "idempotente");
  const ativo = excluirAlunoDeVez(base, bia.id, "2026-12-17T10:00:00.000Z");
  assert.equal(ativo.aplicado, false);
  assert.equal(ativo.motivo, "nao-arquivado");
  assert.deepEqual(ativo.alunos, base.alunos);
});

test("pelo armazenamento: grava anônimo, preserva frequência, cargas e pendentesPorNome; repetir não grava", () => {
  const inicial = dadosIniciais();
  inicial[HISTORICO][PENDENTES_POR_NOME] = { Velho: [registro("h-velho", { id: "Velho", name: "Velho" }, "2026-01-01")] };
  const storage = memoryStorage(comoTexto(inicial));
  const r = excluirAlunoDeVezGuardado(storage, ana.id, "2026-12-17T10:00:00.000Z");
  assert.equal(r.aplicado, true);
  assert.equal(lido(storage, "terra-alunos").find((item) => item.id === ana.id).name, "Aluno removido 001");
  assert.deepEqual(lido(storage, "terra-registro-frequencia"), inicial["terra-registro-frequencia"], "frequência fica");
  assert.deepEqual(lido(storage, "terra-exercicios-cargas"), inicial["terra-exercicios-cargas"], "cargas ficam");
  const historico = lido(storage, HISTORICO);
  assert.deepEqual(historico[ana.id].map((item) => item.studentName), ["Aluno removido 001", "Aluno removido 001"]);
  assert.deepEqual(Object.keys(historico[PENDENTES_POR_NOME]), ["Velho"], "pendentes continuam guardados");
  assert.equal(Object.hasOwn(lido(storage, "terra-planos-ciclo"), ana.id), false);
  assert.deepEqual(lido(storage, "terra-treinadores-v1")[0].practitionerIds, [bia.id]);
  const tudo = JSON.stringify(storage.dump());
  assert.equal(tudo.includes("Ana Souza"), false, "o nome não sobra em nenhum documento");
  assert.equal(tudo.includes("Aninha"), false, "o apelido não sobra em nenhum documento");
  const foto = JSON.stringify(storage.dump());
  const deNovo = excluirAlunoDeVezGuardado(storage, ana.id, "2026-12-18T10:00:00.000Z");
  assert.equal(deNovo.aplicado, false);
  assert.equal(JSON.stringify(storage.dump()), foto, "idempotente: nada é regravado");
});

test("o que sobe para a nuvem (documentos e workout_history_entries) já vai anônimo, sem apagar registro", async () => {
  const inicial = dadosIniciais();
  const linhas = [...inicial[HISTORICO][ana.id], ...inicial[HISTORICO][bia.id]].map((entry) => ({ id: entry.id, practitioner_id: entry.studentId, practitioner_name: entry.studentName, workout_id: entry.workoutId, workout_name: entry.workoutName, letter: entry.letter, completed_date: entry.date, completed_at: entry.completedAt, entry }));
  const docs = Object.fromEntries(Object.entries(inicial).filter(([chave]) => chave !== HISTORICO));
  const cloud = fakeCloud({ docs, history: linhas });
  const cru = memoryStorage(comoTexto(inicial));
  const semTimer = { set: () => 0, clear: () => {} };
  const motor = createCloudSync({ storage: cru, remote: cloud.remote, debounceMs: 0, timers: semTimer });
  assert.equal((await motor.hydrate()).status, "ok");
  await motor.flush();
  const escritasAntes = cloud.writes().length;
  // a mesma porta do app: grava no localStorage e avisa o motor (appStorage)
  const appStorage = { getItem: (chave) => cru.getItem(chave), setItem: (chave, valor) => { cru.setItem(chave, valor); motor.markDirty(chave); }, removeItem: (chave) => cru.removeItem(chave) };
  assert.equal(excluirAlunoDeVezGuardado(appStorage, ana.id, "2026-12-17T10:00:00.000Z").aplicado, true);
  await motor.flush();
  assert.ok(cloud.writes().length > escritasAntes, "a exclusão sobe para a nuvem");
  const docsNuvem = JSON.stringify([...cloud.state.docs.values()].map((doc) => doc.value));
  assert.equal(docsNuvem.includes("Ana Souza"), false, "documentos da nuvem sem o nome");
  assert.equal(docsNuvem.includes("Aninha"), false, "documentos da nuvem sem o apelido");
  assert.equal(cloud.state.docs.get("terra-alunos").value.find((item) => item.id === ana.id).name, "Aluno removido 001");
  assert.deepEqual(cloud.state.docs.get("terra-treinadores-v1").value[0].practitionerIds, [bia.id], "vínculo sai na nuvem");
  const daAna = [...cloud.state.history.values()].filter((row) => row.practitioner_id === ana.id);
  assert.deepEqual(daAna.map((row) => [row.id, row.practitioner_name, row.entry.studentName, row.deleted_at]).sort(), [
    ["h1", "Aluno removido 001", "Aluno removido 001", null],
    ["h2", "Aluno removido 001", "Aluno removido 001", null],
  ], "registros continuam (para estatística), com o rótulo anônimo");
  assert.equal(JSON.stringify([...cloud.state.history.values()]).includes("Ana Souza"), false, "histórico da nuvem sem o nome");
  assert.equal(cloud.writes().some((w) => w.startsWith("softDelete")), false, "nada é apagado na nuvem");
});
