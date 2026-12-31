// F4, achados da revisão cega do segundo lote:
// 1) uma leitura da nuvem em andamento podia trocar a lista local (com a reserva) pela lista da nuvem (sem ela);
//    o envio era "confirmado" (não havia nada a enviar) e a exclusão seguia com um número que a nuvem não tinha;
// 2) a gravação final da lista (aluno já anônimo) não era confirmada: em conflito, a exclusão era desfeita na
//    próxima abertura sem ninguém saber.
// A sequência inteira (reservar -> confirmar -> anonimizar -> confirmar) fica em excluirAlunoDeVezConfirmado.
import test from "node:test";
import assert from "node:assert/strict";
import { excluirAlunoDeVezConfirmado } from "../src/funcionalidades/alunos/arquivo-aluno.mjs";
import { createCloudSync } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos";
const arq = (id, name) => ({ id, name, role: "practitioner", className: "Aprendiz", level: 1, initials: "XX", color: "iron", pin: "1234", active: false, quarantined: true, avatarVariant: "a" });
const ana = arq("practitioner-ana", "Ana"), caio = arq("practitioner-caio", "Caio"), bia = { ...arq("practitioner-bia", "Bia"), active: true, quarantined: false };
const noTimers = { set: () => 0, clear: () => {} };

async function computador(remote, raw = memoryStorage()) {
  const engine = createCloudSync({ storage: raw, remote, timers: noTimers });
  await engine.hydrate();
  const app = { getItem: raw.getItem, setItem: (k, v) => { raw.setItem(k, v); engine.markDirty(k); }, removeItem: (k) => { raw.removeItem(k); engine.markDirty(k); } };
  return { raw, engine, app, confirmar: (k) => engine.confirmarEnvio(k) };
}
const nomes = (lista) => lista.filter((x) => /^Aluno removido/.test(x.name)).map((x) => x.name);
const semRepetidos = (lista) => assert.equal(new Set(nomes(lista)).size, nomes(lista).length, `números repetidos: ${nomes(lista)}`);

test("leitura da nuvem em andamento troca a lista local: a exclusão para e não usa número sem confirmação", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [ana, bia, caio] } });
  let segurar = null;
  // a leitura da lista fica parada até soltar; a leitura da versão mínima demora 5 ms (rede), como na vida real
  const remoteA = { ...cloud.remote, async getDocument(key) {
    if (key === ALUNOS && segurar) await segurar;
    if (key === "terra-versao-minima-v1") await new Promise((r) => setTimeout(r, 5));
    return cloud.remote.getDocument(key);
  } };
  const a = await computador(remoteA), b = await computador(cloud.remote);
  b.app.setItem(ALUNOS, JSON.stringify([ana, { ...bia, name: "Bia L." }, caio]));
  await b.engine.flush();

  let soltar; segurar = new Promise((r) => { soltar = r; });
  const leitura = a.engine.refresh();
  await new Promise((r) => setTimeout(r, 10));
  segurar = null;
  const exclusao = excluirAlunoDeVezConfirmado({ storage: a.app, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: a.confirmar });
  soltar();
  await leitura;
  const r = await exclusao;
  // Item 1 (D1): a leitura que chega no meio JUNTA (a Bia mudou em B, a reserva da Ana é daqui): a reserva não some, a
  // nuvem a recebe e a exclusão termina com o número que a nuvem tem. Antes da junção a leitura trocava a lista e a
  // exclusão parava com "conflito". O que não pode: anonimizar com número que a nuvem não tem.
  if (r.aplicado) {
    assert.equal(r.confirmado, true);
    assert.equal(cloud.state.docs.get(ALUNOS).value.find((x) => x.id === ana.id).name, r.rotulo, "anonimizou só com o número que a nuvem tem");
    assert.equal(cloud.state.docs.get(ALUNOS).value.find((x) => x.id === bia.id).name, "Bia L.", "a mudança de B ficou");
  } else {
    assert.equal(r.motivo, "conflito");
    assert.equal(JSON.parse(a.raw.getItem(ALUNOS)).find((x) => x.id === ana.id).name, "Ana", "Ana não foi anonimizada com número não confirmado");
  }

  // B exclui o Caio em seguida: pega o próximo número livre; ninguém repete número. Se a Ana já ficou com o 001 na
  // nuvem (junção acima), o 001 que B calculou com a lista velha é recusado (conflito) e repetir pega o 002.
  let rb = await excluirAlunoDeVezConfirmado({ storage: b.app, alunoId: caio.id, agora: "2026-12-17T10:00:01.000Z", confirmar: b.confirmar });
  if (!rb.aplicado && r.aplicado) {
    assert.equal(rb.motivo, "conflito");
    rb = await excluirAlunoDeVezConfirmado({ storage: b.app, alunoId: caio.id, agora: "2026-12-17T10:00:02.000Z", confirmar: b.confirmar });
  }
  assert.equal(rb.aplicado, true);
  assert.equal(rb.confirmado, true);
  assert.equal(rb.rotulo, r.aplicado ? "Aluno removido 002" : "Aluno removido 001");
  await a.engine.flush();
  semRepetidos(cloud.state.docs.get(ALUNOS).value);
  semRepetidos(JSON.parse(a.raw.getItem(ALUNOS)));
});

test("lista alterada em outro computador antes da gravação final: a exclusão avisa que não terminou; repetir termina com o mesmo número", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [ana, bia, caio] } });
  const a = await computador(cloud.remote), b = await computador(cloud.remote);
  const r = await excluirAlunoDeVezConfirmado({
    storage: a.app, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: a.confirmar,
    antesDeAnonimizar: async () => { // B vê a reserva e muda outro aluno no meio
      await b.engine.refresh();
      const lista = JSON.parse(b.raw.getItem(ALUNOS));
      b.app.setItem(ALUNOS, JSON.stringify(lista.map((x) => (x.id === bia.id ? { ...x, name: "Bia L." } : x))));
      await b.engine.flush();
      return true;
    },
  });
  // Item 1 (D1): B mudou OUTRO aluno: a gravação final junta e a nuvem aceita
  assert.equal(r.aplicado, true, "anonimizou neste computador");
  assert.equal(r.confirmado, true, "outro aluno mudado em B: junta e termina");
  assert.equal(cloud.state.docs.get(ALUNOS).value.find((x) => x.id === ana.id).name, "Aluno removido 001");
  assert.equal(cloud.state.docs.get(ALUNOS).value.find((x) => x.id === bia.id).name, "Bia L.");
  semRepetidos(cloud.state.docs.get(ALUNOS).value);
});

test("o MESMO aluno alterado em outro computador antes da gravação final: a exclusão avisa que não terminou; repetir termina com o mesmo número", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [ana, bia, caio] } });
  const a = await computador(cloud.remote), b = await computador(cloud.remote);
  const r = await excluirAlunoDeVezConfirmado({
    storage: a.app, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: a.confirmar,
    antesDeAnonimizar: async () => { // B vê a reserva e muda a própria Ana no meio (conflito verdadeiro)
      await b.engine.refresh();
      const lista = JSON.parse(b.raw.getItem(ALUNOS));
      b.app.setItem(ALUNOS, JSON.stringify(lista.map((x) => (x.id === ana.id ? { ...x, pin: "9999" } : x.id === bia.id ? { ...x, name: "Bia L." } : x))));
      await b.engine.flush();
      return true;
    },
  });
  assert.equal(r.aplicado, true, "anonimizou neste computador");
  assert.equal(r.confirmado, false, "mas a nuvem não aceitou a lista final: a tela avisa");
  const naNuvem = cloud.state.docs.get(ALUNOS).value.find((x) => x.id === ana.id);
  assert.equal(naNuvem.name, "Ana");
  assert.equal(naNuvem.removedNumberReserved, 1, "a reserva confirmada ficou na nuvem");

  // recarregar (outro computador, ou o mesmo depois de abrir de novo) e repetir: termina com o mesmo número
  const c = await computador(cloud.remote);
  const fim = await excluirAlunoDeVezConfirmado({ storage: c.app, alunoId: ana.id, agora: "2026-12-17T10:05:00.000Z", confirmar: c.confirmar });
  assert.equal(fim.aplicado, true);
  assert.equal(fim.confirmado, true);
  assert.equal(fim.rotulo, "Aluno removido 001");
  const lista = cloud.state.docs.get(ALUNOS).value;
  assert.equal(lista.find((x) => x.id === ana.id).name, "Aluno removido 001");
  assert.equal(lista.find((x) => x.id === bia.id).name, "Bia L.", "a mudança do outro computador ficou");
  semRepetidos(lista);
});

test("sem nuvem (modo local): segue como antes, sem confirmação", async () => {
  const raw = memoryStorage({ [ALUNOS]: JSON.stringify([ana, bia]) });
  const r = await excluirAlunoDeVezConfirmado({ storage: raw, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: null });
  assert.equal(r.aplicado, true);
  assert.equal(r.confirmado, true);
  assert.equal(JSON.parse(raw.getItem(ALUNOS)).find((x) => x.id === ana.id).name, "Aluno removido 001");
});

test("servidor antigo falha antes de anonimizar: nada é anonimizado, a reserva fica para a próxima tentativa", async () => {
  const raw = memoryStorage({ [ALUNOS]: JSON.stringify([ana, bia]) });
  const r = await excluirAlunoDeVezConfirmado({ storage: raw, alunoId: ana.id, agora: "2026-12-17T10:00:00.000Z", confirmar: null, antesDeAnonimizar: async () => false });
  assert.equal(r.aplicado, false);
  assert.equal(r.motivo, "servidor-antigo");
  const salva = JSON.parse(raw.getItem(ALUNOS)).find((x) => x.id === ana.id);
  assert.equal(salva.name, "Ana");
  assert.equal(salva.removedNumberReserved, 1);
});
