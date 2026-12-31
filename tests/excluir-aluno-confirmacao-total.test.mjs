// F4, achados da segunda revisão cega do segundo lote ("Excluir de vez" com a nuvem ligada):
// 1) depois de "feito aqui, mas a nuvem não aceitou", clicar de novo sem recarregar dava "já excluído" e a tela
//    fechava como sucesso, com o nome ainda na nuvem;
// 2) só a lista de alunos era conferida: plano, trocas de exercício, vínculo com professor e histórico podiam ficar
//    em conflito (com o nome/dados na nuvem) e a tela dizia sucesso;
// 3) confirmarEnvio dizia "ok" só por a chave não estar na fila, sem conferir que a nuvem tem o conteúdo daqui
//    (gravação feita antes de o ouvinte da fachada ligar).
import test from "node:test";
import assert from "node:assert/strict";
import { excluirAlunoDeVezConfirmado } from "../src/funcionalidades/alunos/arquivo-aluno.mjs";
import { createCloudSync } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos", PLANOS = "terra-planos-ciclo", TREIN = "terra-treinadores-v1", HIST = "terra-historico-treinos";
const arq = (id, name) => ({ id, name, role: "practitioner", className: "Aprendiz", level: 1, initials: "XX", color: "iron", pin: "1234", active: false, quarantined: true, avatarVariant: "a" });
const ana = arq("practitioner-ana", "Ana"), caio = arq("practitioner-caio", "Caio"), bia = { ...arq("practitioner-bia", "Bia"), active: true, quarantined: false };
const noTimers = { set: () => 0, clear: () => {} };
const entrada = (id, aluno) => ({ id, studentId: aluno.id, studentName: aluno.name, workoutId: "w", workoutName: "T", letter: "A", date: "2026-12-01", completedAt: "2026-12-01T10:00:00.000Z" });

async function computador(remote, raw = memoryStorage()) {
  const engine = createCloudSync({ storage: raw, remote, timers: noTimers });
  await engine.hydrate();
  const app = { getItem: raw.getItem, setItem: (k, v) => { raw.setItem(k, v); engine.markDirty(k); }, removeItem: (k) => { raw.removeItem(k); engine.markDirty(k); } };
  return { raw, engine, app, confirmar: (k) => engine.confirmarEnvio(k) };
}

test("segundo clique sem recarregar depois de 'a nuvem não aceitou': não vira sucesso", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [ana, bia, caio] } });
  const a = await computador(cloud.remote), b = await computador(cloud.remote);
  const r = await excluirAlunoDeVezConfirmado({
    storage: a.app, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: a.confirmar,
    antesDeAnonimizar: async () => {
      await b.engine.refresh();
      const lista = JSON.parse(b.raw.getItem(ALUNOS));
      // Item 1 (D1): B muda a PRÓPRIA Ana (conflito verdadeiro; mudança em outro aluno agora junta, teste abaixo)
      b.app.setItem(ALUNOS, JSON.stringify(lista.map((x) => (x.id === ana.id ? { ...x, pin: "9999" } : x))));
      await b.engine.flush();
      return true;
    },
  });
  assert.equal(r.aplicado, true);
  assert.equal(r.confirmado, false);
  assert.equal(cloud.state.docs.get(ALUNOS).value.find((x) => x.id === ana.id).name, "Ana", "a nuvem ainda tem o nome");
  const r2 = await excluirAlunoDeVezConfirmado({ storage: a.app, alunoId: ana.id, agora: "2026-12-17T10:01:00.000Z", confirmar: a.confirmar });
  const nomeNaNuvem = cloud.state.docs.get(ALUNOS).value.find((x) => x.id === ana.id).name;
  assert.equal(r2.confirmado, nomeNaNuvem === "Aluno removido 001", "a segunda tentativa só diz que terminou se a nuvem ficou sem o nome");
});

test("Item 1 (D1): outro aluno mudado em outro computador no meio da exclusão: junta e a exclusão termina", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [ana, bia, caio] } });
  const a = await computador(cloud.remote), b = await computador(cloud.remote);
  const r = await excluirAlunoDeVezConfirmado({
    storage: a.app, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: a.confirmar,
    antesDeAnonimizar: async () => {
      await b.engine.refresh();
      const lista = JSON.parse(b.raw.getItem(ALUNOS));
      b.app.setItem(ALUNOS, JSON.stringify(lista.map((x) => (x.id === bia.id ? { ...x, name: "Bia L." } : x))));
      await b.engine.flush();
      return true;
    },
  });
  assert.equal(r.aplicado, true);
  assert.equal(r.confirmado, true);
  const lista = cloud.state.docs.get(ALUNOS).value;
  assert.equal(lista.find((x) => x.id === ana.id).name, "Aluno removido 001");
  assert.equal(lista.find((x) => x.id === bia.id).name, "Bia L.");
});

test("plano e vínculo com professor em conflito na nuvem: a exclusão não diz que terminou", async () => {
  const cloud = fakeCloud({ docs: {
    [ALUNOS]: [ana, bia],
    [PLANOS]: { [ana.id]: { totalCycles: 3, workoutIds: ["w"] }, [bia.id]: { totalCycles: 2, workoutIds: ["w"] } },
    [TREIN]: [{ id: "t1", name: "Prof", practitionerIds: [ana.id, bia.id] }],
  } });
  const a = await computador(cloud.remote), b = await computador(cloud.remote);
  const r = await excluirAlunoDeVezConfirmado({
    storage: a.app, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: a.confirmar,
    antesDeAnonimizar: async () => {
      const p = JSON.parse(b.raw.getItem(PLANOS));
      // Item 1 (D1): B muda o plano da PRÓPRIA Ana (conflito verdadeiro: A apaga, B altera); a nuvem fica com o de B
      b.app.setItem(PLANOS, JSON.stringify({ ...p, [ana.id]: { ...p[ana.id], totalCycles: 9 } }));
      const t = JSON.parse(b.raw.getItem(TREIN));
      b.app.setItem(TREIN, JSON.stringify(t.map((x) => ({ ...x, name: "Prof. X" }))));
      await b.engine.flush();
      return true;
    },
  });
  assert.ok(cloud.state.docs.get(PLANOS).value[ana.id], "o plano da Ana ficou na nuvem (conflito)");
  assert.equal(r.aplicado, true);
  assert.equal(r.confirmado, false, "a tela precisa avisar que não terminou");
});

test("Item 1 (D1): plano de OUTRO aluno e nome do professor mudados em outro computador: junta e a exclusão termina", async () => {
  const cloud = fakeCloud({ docs: {
    [ALUNOS]: [ana, bia],
    [PLANOS]: { [ana.id]: { totalCycles: 3, workoutIds: ["w"] }, [bia.id]: { totalCycles: 2, workoutIds: ["w"] } },
    [TREIN]: [{ id: "t1", name: "Prof", practitionerIds: [ana.id, bia.id] }],
  } });
  const a = await computador(cloud.remote), b = await computador(cloud.remote);
  const r = await excluirAlunoDeVezConfirmado({
    storage: a.app, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: a.confirmar,
    antesDeAnonimizar: async () => {
      const p = JSON.parse(b.raw.getItem(PLANOS));
      b.app.setItem(PLANOS, JSON.stringify({ ...p, [bia.id]: { ...p[bia.id], totalCycles: 9 } }));
      const t = JSON.parse(b.raw.getItem(TREIN));
      b.app.setItem(TREIN, JSON.stringify(t.map((x) => ({ ...x, name: "Prof. X" }))));
      await b.engine.flush();
      return true;
    },
  });
  assert.equal(r.aplicado, true);
  assert.equal(r.confirmado, true);
  assert.equal(cloud.state.docs.get(PLANOS).value[ana.id], undefined, "o plano da Ana saiu da nuvem");
  assert.equal(cloud.state.docs.get(PLANOS).value[bia.id].totalCycles, 9, "a mudança de B no plano da Bia ficou");
  assert.deepEqual(cloud.state.docs.get(TREIN).value[0], { id: "t1", name: "Prof. X", practitionerIds: [bia.id] });
});

test("sem conflito em nenhum documento: confirma e a nuvem fica sem nome, plano e vínculo", async () => {
  const cloud = fakeCloud({ docs: {
    [ALUNOS]: [ana, bia],
    [PLANOS]: { [ana.id]: { totalCycles: 3, workoutIds: ["w"] } },
    [TREIN]: [{ id: "t1", name: "Prof", practitionerIds: [ana.id, bia.id] }],
  } });
  const a = await computador(cloud.remote);
  a.app.setItem(HIST, JSON.stringify({ [ana.id]: [entrada("h-ana", ana)] }));
  await a.engine.flush();
  const r = await excluirAlunoDeVezConfirmado({ storage: a.app, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: a.confirmar });
  assert.equal(r.confirmado, true);
  assert.equal(cloud.state.docs.get(ALUNOS).value.find((x) => x.id === ana.id).name, "Aluno removido 001");
  assert.equal(cloud.state.docs.get(PLANOS).value[ana.id], undefined);
  assert.deepEqual(cloud.state.docs.get(TREIN).value[0].practitionerIds, [bia.id]);
  assert.equal(cloud.state.history.get("h-ana").practitioner_name, "Aluno removido 001");
});

test("confirmarEnvio confere o conteúdo: gravação que não passou pela fila sobe antes de dizer ok", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [ana, bia] } });
  const a = await computador(cloud.remote);
  // gravação direta (sem markDirty), como a que acontece antes de o ouvinte da fachada ligar
  a.raw.setItem(ALUNOS, JSON.stringify([{ ...ana, name: "Aluno removido 001" }, bia]));
  const envio = await a.engine.confirmarEnvio(ALUNOS);
  const naNuvem = cloud.state.docs.get(ALUNOS).value.find((x) => x.id === ana.id).name;
  assert.ok(!envio.ok || naNuvem === "Aluno removido 001", `confirmou ok=${envio.ok} com a nuvem dizendo ${naNuvem}`);
  assert.equal(envio.ok, true, "o conteúdo daqui foi enviado");
  assert.equal(naNuvem, "Aluno removido 001");
});

test("modo local, aluno já excluído: repetir não mostra erro", async () => {
  const raw = memoryStorage({ [ALUNOS]: JSON.stringify([{ ...ana, name: "Aluno removido 001", removedNumber: 1, removedAt: "x" }, bia]) });
  const r = await excluirAlunoDeVezConfirmado({ storage: raw, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: null });
  assert.equal(r.motivo, "ja-excluido");
  assert.equal(r.confirmado, true);
});
