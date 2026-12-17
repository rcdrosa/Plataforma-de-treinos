// F4 e F3 (segundo lote regras-ricardo-lgpd): "Excluir de vez" que para no meio pode ser repetida e dá o mesmo
// resultado; o número de "Aluno removido NNN" é RESERVADO antes (gravado na lista de alunos) e reaproveitado;
// nunca dois alunos com o mesmo número, nem com dois computadores excluindo ao mesmo tempo (a reserva só vale
// depois de a nuvem aceitá-la). F3: no GitHub Pages sem nuvem o servidor antigo (D1) não existe e responde 404:
// isso não impede a exclusão.
import test from "node:test";
import assert from "node:assert/strict";
import {
  apagarRegistrosNoServidorAntigo,
  excluirAlunoDeVezGuardado,
  proximoNumeroRemovido,
  reservarExclusaoGuardada,
  reservarNumeroRemocao,
} from "../src/funcionalidades/alunos/arquivo-aluno.mjs";
import { createCloudSync } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos";
const HISTORICO = "terra-historico-treinos";
const PLANOS = "terra-planos-ciclo";
const arquivado = (id, name) => ({ id, name, role: "practitioner", className: "Aprendiz", level: 1, initials: "XX", color: "iron", pin: "1234", active: false, quarantined: true, avatarVariant: "a" });
const ana = arquivado("practitioner-ana", "Ana Souza");
const caio = arquivado("practitioner-caio", "Caio Reis");
const bia = { ...arquivado("practitioner-bia", "Bia Lima"), active: true, quarantined: false };
const registro = (id, aluno) => ({ id, studentId: aluno.id, studentName: aluno.name, date: "2026-09-02", completedAt: "2026-09-02T12:00:00.000Z", workoutId: "w1", workoutName: "Treino A", letter: "A" });
const plano = { totalCycles: 4, workoutIds: ["w1"], completed: [], assignedAt: "2026-09-01" };
function inicial() {
  return {
    [ALUNOS]: JSON.stringify([ana, bia, caio]),
    "terra-treinadores-v1": JSON.stringify([]),
    [HISTORICO]: JSON.stringify({ [ana.id]: [registro("h1", ana)], [caio.id]: [registro("h2", caio)] }),
    [PLANOS]: JSON.stringify({ [ana.id]: plano, [caio.id]: plano }),
    "terra-exercicios-substituicoes": JSON.stringify({}),
  };
}
const lido = (storage, chave) => JSON.parse(storage.getItem(chave));
const rotulos = (storage) => lido(storage, ALUNOS).filter((aluno) => /^Aluno removido/.test(aluno.name)).map((aluno) => aluno.name);
/** storage que falha UMA vez ao gravar a chave pedida (simula a aba fechada / navegador sem espaço no meio). */
function quebraUmaVez(storage, chave) {
  let quebrou = false;
  return { ...storage, getItem: storage.getItem, setItem(k, v) { if (k === chave && !quebrou) { quebrou = true; throw new Error("falha simulada"); } storage.setItem(k, v); }, removeItem: storage.removeItem };
}

test("a reserva guarda o número no aluno e é reaproveitada; reservado conta como usado para os outros", () => {
  const r1 = reservarNumeroRemocao([ana, bia, caio], ana.id);
  assert.equal(r1.aplicado, true);
  assert.equal(r1.numero, 1);
  const comReserva = r1.lista;
  assert.equal(comReserva.find((item) => item.id === ana.id).removedNumberReserved, 1);
  assert.equal(comReserva.find((item) => item.id === ana.id).name, "Ana Souza", "reservar ainda não anonimiza");
  const r2 = reservarNumeroRemocao(comReserva, ana.id);
  assert.equal(r2.numero, 1, "repetir reaproveita");
  assert.equal(r2.mudou, false);
  assert.equal(proximoNumeroRemovido(comReserva), 2, "outra exclusão não pega o número reservado");
  assert.equal(reservarNumeroRemocao([ana, bia, caio], bia.id).motivo, "nao-arquivado");
});

test("exclusão interrompida no meio, outra exclusão no intervalo, e a primeira repetida: mesmo número, sem repetição", () => {
  const base = memoryStorage(inicial());
  // 1ª tentativa: para ao gravar os planos (o histórico já tinha sido gravado)
  assert.throws(() => excluirAlunoDeVezGuardado(quebraUmaVez(base, PLANOS), ana.id, "2026-12-17T10:00:00.000Z"), /falha simulada/);
  assert.equal(lido(base, ALUNOS).find((item) => item.id === ana.id).removedNumberReserved, 1, "o número ficou reservado");
  assert.ok(lido(base, PLANOS)[ana.id], "o plano ainda não tinha saído");
  // no intervalo, o Caio é excluído: recebe o 002, não o 001 reservado
  const caioFeito = excluirAlunoDeVezGuardado(base, caio.id, "2026-12-17T10:05:00.000Z");
  assert.equal(caioFeito.rotulo, "Aluno removido 002");
  // 2ª tentativa da Ana: termina com o mesmo número
  const anaFeita = excluirAlunoDeVezGuardado(base, ana.id, "2026-12-17T10:10:00.000Z");
  assert.equal(anaFeita.aplicado, true);
  assert.equal(anaFeita.rotulo, "Aluno removido 001");
  const anaFinal = lido(base, ALUNOS).find((item) => item.id === ana.id);
  assert.equal(anaFinal.name, "Aluno removido 001");
  assert.equal("removedNumberReserved" in anaFinal, false, "a reserva sai quando a exclusão termina");
  assert.equal(lido(base, PLANOS)[ana.id], undefined, "o plano saiu na repetição");
  assert.equal(lido(base, HISTORICO)[ana.id][0].studentName, "Aluno removido 001");
  assert.deepEqual(rotulos(base).sort(), ["Aluno removido 001", "Aluno removido 002"]);
  // 3ª vez: nada muda
  const textoAntes = JSON.stringify(base.dump());
  assert.equal(excluirAlunoDeVezGuardado(base, ana.id, "2026-12-17T11:00:00.000Z").motivo, "ja-excluido");
  assert.equal(JSON.stringify(base.dump()), textoAntes);
});

test("parada logo depois da reserva (antes do histórico): repetir termina com o número reservado", () => {
  const base = memoryStorage(inicial());
  assert.throws(() => excluirAlunoDeVezGuardado(quebraUmaVez(base, HISTORICO), ana.id, "2026-12-17T10:00:00.000Z"), /falha simulada/);
  assert.equal(lido(base, HISTORICO)[ana.id][0].studentName, "Ana Souza", "o histórico não chegou a mudar");
  const feita = excluirAlunoDeVezGuardado(base, ana.id, "2026-12-17T10:01:00.000Z");
  assert.equal(feita.rotulo, "Aluno removido 001");
  assert.equal(lido(base, HISTORICO)[ana.id][0].studentName, "Aluno removido 001");
});

test("reserva que outro aluno já usa (chegou de outro lugar): a exclusão pega um número novo, nunca repete", () => {
  const anaReservada = { ...ana, removedNumberReserved: 1 };
  const outro = { ...arquivado("practitioner-davi", "Aluno removido 001"), removedNumber: 1, pin: "" };
  const base = memoryStorage({ ...inicial(), [ALUNOS]: JSON.stringify([anaReservada, bia, caio, outro]) });
  const feita = excluirAlunoDeVezGuardado(base, ana.id, "2026-12-17T10:00:00.000Z");
  assert.equal(feita.rotulo, "Aluno removido 002");
  assert.deepEqual(rotulos(base).sort(), ["Aluno removido 001", "Aluno removido 002"]);
});

test("dois computadores excluindo ao mesmo tempo: a nuvem aceita uma reserva só; o outro recarrega e pega o próximo", async () => {
  const noTimers = { set: () => 0, clear: () => {} };
  const cloud = fakeCloud({ docs: { [ALUNOS]: [ana, bia, caio] } });
  const maquina = async () => {
    const raw = memoryStorage();
    const engine = createCloudSync({ storage: raw, remote: cloud.remote, timers: noTimers });
    await engine.hydrate();
    // como o appStorage: grava e avisa o motor
    const app = { getItem: raw.getItem, setItem: (k, v) => { raw.setItem(k, v); engine.markDirty(k); }, removeItem: (k) => { raw.removeItem(k); engine.markDirty(k); } };
    return { raw, engine, app };
  };
  const a = await maquina(), b = await maquina();
  const reservaA = reservarExclusaoGuardada(a.app, ana.id);
  const reservaB = reservarExclusaoGuardada(b.app, caio.id);
  assert.equal(reservaA.numero, 1);
  assert.equal(reservaB.numero, 1, "cada computador, sozinho, calcula o 001");
  assert.deepEqual(await a.engine.confirmarEnvio(ALUNOS), { ok: true });
  assert.deepEqual(await b.engine.confirmarEnvio(ALUNOS), { ok: false, motivo: "conflito" }, "a nuvem recusa a segunda reserva do 001");
  // o computador B recarrega (motor novo, mesmo navegador): a lista da nuvem vence (a dele fica guardada na fila
  // de conflitos) e ele tenta de novo
  const recarregada = createCloudSync({ storage: b.raw, remote: cloud.remote, timers: noTimers });
  await recarregada.hydrate();
  const appB = { getItem: b.raw.getItem, setItem: (k, v) => { b.raw.setItem(k, v); recarregada.markDirty(k); }, removeItem: b.raw.removeItem };
  const novaReservaB = reservarExclusaoGuardada(appB, caio.id);
  assert.equal(novaReservaB.numero, 2);
  assert.deepEqual(await recarregada.confirmarEnvio(ALUNOS), { ok: true });
  const naNuvem = cloud.state.docs.get(ALUNOS).value;
  assert.deepEqual(naNuvem.map((aluno) => aluno.removedNumberReserved).filter(Boolean).sort(), [1, 2]);
});

test("F3: servidor antigo ausente (404 do GitHub Pages) não impede a exclusão; erro de verdade impede", async () => {
  const pedidos = [];
  // `apagar(id)` é a chamada de rede; no app ela é escrita como historicoTreinosApi(`/api/workout-history?id=…`, DELETE)
  // no controlador (o contrato de tests/nuvem-sem-api-d1.test.mjs exige o endereço junto de historicoTreinosApi)
  const pages = async (id) => { pedidos.push(id); return new Response("Not Found", { status: 404 }); };
  const semServidor = await apagarRegistrosNoServidorAntigo([registro("h1", ana), registro("h2", ana)], pages);
  assert.deepEqual(semServidor, { ok: true, falhas: 0, semServidor: true });
  assert.deepEqual(pedidos, ["h1", "h2"]);
  const comD1 = await apagarRegistrosNoServidorAntigo([registro("h1", ana)], async () => new Response(null, { status: 204 }));
  assert.deepEqual(comD1, { ok: true, falhas: 0, semServidor: false });
  const quebrado = await apagarRegistrosNoServidorAntigo([registro("h1", ana)], async () => new Response("erro", { status: 500 }));
  assert.equal(quebrado.ok, false);
  const semInternet = await apagarRegistrosNoServidorAntigo([registro("h1", ana)], async () => { throw new TypeError("Failed to fetch"); });
  assert.equal(semInternet.ok, false);
  assert.deepEqual(await apagarRegistrosNoServidorAntigo([], pages), { ok: true, falhas: 0, semServidor: false });
});
