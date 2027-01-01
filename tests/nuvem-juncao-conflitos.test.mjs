// Item 1 (M-20261231-01, decisão D1): quando dois computadores (ou Chrome e Firefox na mesma máquina, cada um com o seu
// localStorage) mudam o MESMO documento, o motor junta por aluno (ou por id): o que só um lado mudou entra no resultado;
// o que os dois mudaram na mesma parte, de jeitos diferentes, é conflito verdadeiro: a nuvem fica e o valor daqui vai para a
// fila, que aparece na tela «Alterações guardadas neste computador». Documento de valor único (perfil do administrador...)
// segue como antes. Motor real + Supabase FALSO com estado (sem rede); a conclusão de treino usa as funções reais
// (createConclusaoTreino, commitConclusaoTreino e a recompensa de XP), como o app faz.
import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync, HISTORICO_KEY, SYNC_QUEUE_KEY } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { commitConclusaoTreino, createConclusaoTreino } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { selectedOrRecommendedTreinoId } from "../src/funcionalidades/treinos/selecao-treino-livre.mjs";
import { reconcileXpRecompensasFromBaseline } from "../src/funcionalidades/gamificacao/recompensas-xp.mjs";
import { alteracoesGuardadas, descartarAlteracaoGuardada, usarAlteracaoGuardada } from "../src/funcionalidades/nuvem/alteracoes-guardadas.mjs";
import { referenciasExercicioGuardadas } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos", PLANOS = "terra-planos-ciclo", FREQ = "terra-registro-frequencia", XP = "terra-xp-recompensas-v1";
const ADMIN = "terra-perfil-administrador-v1";
const noTimers = { set: () => 0, clear: () => {} };
const CONFIRMA = (item) => ({ confirmado: true, chaveDigitada: item.documento }); // as duas confirmações da tela (E3)
const ler = (storage, key) => JSON.parse(storage.getItem(key));
const aluno = (id, name, extra = {}) => ({ id, name, role: "practitioner", active: true, level: 1, xpBalance: 0, xpTotal: 0, xpRewardIds: [], ...extra });
const TREINOS = { w1: { id: "w1", name: "Treino A", blocks: [{ id: "b1", exercises: [] }] }, w2: { id: "w2", name: "Treino B", blocks: [{ id: "b2", exercises: [] }] } };
const plano = () => ({ totalCycles: 4, workoutIds: ["w1", "w2"], completed: [], assignedAt: "2026-12-01T10:00:00.000Z" });

/** Um navegador: localStorage próprio, o motor real e a "fachada" (appStorage) que avisa o motor a cada gravação. */
function navegador(cloud, storage = memoryStorage()) {
  const logs = [];
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers, log: (texto) => logs.push(texto) });
  const fachada = {
    get length() { return storage.length; }, key: (i) => storage.key(i), getItem: (k) => storage.getItem(k),
    setItem: (k, v) => { storage.setItem(k, v); engine.markDirty(k); }, removeItem: (k) => { storage.removeItem(k); engine.markDirty(k); },
  };
  return { storage, engine, fachada, logs, reabrir: async () => { const outro = navegador(cloud, storage); await outro.engine.hydrate(); return outro; } };
}
async function abrir(cloud) { const n = navegador(cloud); assert.equal((await n.engine.hydrate()).status, "ok"); return n; }

/** Conclusão de treino como o controlador faz: frequência, histórico, plano (commit) e a recompensa de XP no aluno. */
function concluir(n, alunoId, execucao, date) {
  const s = n.fachada, alunos = ler(s, ALUNOS), perfil = alunos.find((a) => a.id === alunoId);
  const planos = ler(s, PLANOS), plan = planos[alunoId], historico = ler(s, HISTORICO_KEY) || {};
  const antes = (historico[alunoId] || []).slice();
  const workout = TREINOS[selectedOrRecommendedTreinoId({ id: alunoId }, plan)];
  const result = createConclusaoTreino({
    studentName: perfil.name, workout, workoutTier: "iniciante", plan, letter: "A", sequence: 1, date, completedAt: `${date}T10:00:00.000Z`,
    blocks: workout.blocks, trainingLog: ler(s, FREQ) || {}, workoutHistory: historico, cyclePlans: planos, executionId: execucao,
    practitionerId: alunoId, expectedCompletedCount: plan.completed.length,
  });
  assert.equal(result.applied, true, `conclusão aplicada (${result.reason || ""})`);
  commitConclusaoTreino(s, result, null);
  const xp = reconcileXpRecompensasFromBaseline({ storage: s, profile: perfil, baselineSources: { workout: antes }, sources: { workout: result.workoutHistory[alunoId] } });
  if (xp.profiles) s.setItem(ALUNOS, JSON.stringify(xp.profiles)); // setAdminAlunos regrava o documento inteiro
  return result.id;
}

/** O que os painéis da aluna mostram: calendário/registro (histórico), frequência, posição no plano e XP. */
function paineis(storage, alunoId) {
  const historico = ler(storage, HISTORICO_KEY)?.[alunoId] || [];
  const perfil = ler(storage, ALUNOS).find((a) => a.id === alunoId);
  const recompensas = ler(storage, XP)?.profiles?.find((p) => p.practitionerId === alunoId);
  return {
    historico: historico.map((e) => e.id).sort(),
    frequencia: (ler(storage, FREQ)?.[alunoId] || []).length,
    plano: (ler(storage, PLANOS)?.[alunoId]?.completed || []).map((c) => c.historyEntryId).sort(),
    xpTotal: perfil.xpTotal,
    xpTreinos: (perfil.xpRewardIds || []).filter((id) => id.startsWith("xp-reward-v1:workout:")).length,
    conhecidos: (recompensas?.sources?.workout?.knownIds || []).length,
  };
}
function coerentes(storage, alunoId, ids) {
  const p = paineis(storage, alunoId), n = ids.length;
  assert.deepEqual(p.historico, [...ids].sort(), "o registro (calendário) tem as conclusões dos dois navegadores");
  assert.equal(p.frequencia, n, "a frequência conta todas as conclusões");
  assert.deepEqual(p.plano, [...ids].sort(), "a posição no plano conta todas as conclusões");
  assert.equal(p.xpTotal, 900 * n, "XP: 900 por treino, sem contar duas vezes");
  assert.equal(p.xpTreinos, n, "uma recompensa por treino no perfil");
  assert.equal(p.conhecidos, n, "e a lista de recompensas conhecidas confere");
}
function nuvemCom(extraDocs = {}) {
  return fakeCloud({ docs: { [ALUNOS]: [aluno("p-joy", "Joy"), aluno("p-ana", "Ana")], [PLANOS]: { "p-joy": plano(), "p-ana": plano() }, [FREQ]: {}, ...extraDocs } });
}

test("(i) A muda o aluno X e B o aluno Y no mesmo documento: depois de enviar e recarregar, A, B e a nuvem têm as duas alterações", async () => {
  const cloud = nuvemCom();
  const a = await abrir(cloud), b = await abrir(cloud);
  a.fachada.setItem(ALUNOS, JSON.stringify(ler(a.storage, ALUNOS).map((x) => (x.id === "p-joy" ? { ...x, name: "Joy Silva" } : x))));
  b.fachada.setItem(ALUNOS, JSON.stringify(ler(b.storage, ALUNOS).map((x) => (x.id === "p-ana" ? { ...x, name: "Ana Souza" } : x))));
  await a.engine.flush();
  await b.engine.flush();
  const nomes = (lista) => Object.fromEntries(lista.map((x) => [x.id, x.name]));
  assert.deepEqual(nomes(cloud.state.docs.get(ALUNOS).value), { "p-joy": "Joy Silva", "p-ana": "Ana Souza" }, "a nuvem ficou com as duas");
  const a2 = await a.reabrir(), b2 = await b.reabrir();
  assert.deepEqual(nomes(ler(a2.storage, ALUNOS)), { "p-joy": "Joy Silva", "p-ana": "Ana Souza" });
  assert.deepEqual(nomes(ler(b2.storage, ALUNOS)), { "p-joy": "Joy Silva", "p-ana": "Ana Souza" });
  assert.deepEqual(alteracoesGuardadas(b2.storage), [], "nada ficou guardado: não houve conflito verdadeiro");
});

test("(i') mapa por aluno: A muda o plano da Joy e B o da Ana; a recarga dos dois junta sem perder nenhum", async () => {
  const cloud = nuvemCom();
  const a = await abrir(cloud), b = await abrir(cloud);
  const mudar = (n, id, total) => { const p = ler(n.storage, PLANOS); p[id] = { ...p[id], totalCycles: total }; n.fachada.setItem(PLANOS, JSON.stringify(p)); };
  mudar(a, "p-joy", 6);
  mudar(b, "p-ana", 8);
  await a.engine.flush();
  await b.engine.flush();
  const a2 = await a.reabrir(), b2 = await b.reabrir();
  for (const n of [a2, b2]) {
    assert.equal(ler(n.storage, PLANOS)["p-joy"].totalCycles, 6);
    assert.equal(ler(n.storage, PLANOS)["p-ana"].totalCycles, 8);
  }
  assert.equal(cloud.state.docs.get(PLANOS).value["p-ana"].totalCycles, 8);
  assert.equal(cloud.state.docs.get(PLANOS).value["p-joy"].totalCycles, 6);
});

test("(ii) A e B mudam o MESMO aluno de jeitos diferentes: a nuvem fica com quem gravou primeiro, o outro aparece na tela e «Usar esta versão» o aplica", async () => {
  const cloud = nuvemCom();
  const a = await abrir(cloud), b = await abrir(cloud);
  const renomear = (n, nome) => n.fachada.setItem(ALUNOS, JSON.stringify(ler(n.storage, ALUNOS).map((x) => (x.id === "p-joy" ? { ...x, name: nome } : x))));
  renomear(a, "Joy Primeira");
  renomear(b, "Joy Segunda");
  await a.engine.flush();
  await b.engine.flush();
  const nomeNuvem = () => cloud.state.docs.get(ALUNOS).value.find((x) => x.id === "p-joy").name;
  assert.equal(nomeNuvem(), "Joy Primeira", "a nuvem fica com a de quem gravou primeiro");
  const guardadas = alteracoesGuardadas(b.storage);
  assert.equal(guardadas.length, 1, "a de B ficou guardada");
  assert.equal(guardadas[0].documento, ALUNOS);
  assert.equal(guardadas[0].alunoId, "p-joy");
  assert.equal(guardadas[0].aluno, "Joy Primeira", "o nome do aluno como está agora");
  assert.match(guardadas[0].resumo, /Joy Segunda/);
  assert.equal(ler(b.storage, ALUNOS).find((x) => x.id === "p-joy").name, "Joy Primeira", "B mostra a versão da nuvem");
  const usado = usarAlteracaoGuardada(b.fachada, guardadas[0].id, CONFIRMA(guardadas[0]));
  assert.equal(usado.ok, true);
  await b.engine.flush();
  assert.equal(nomeNuvem(), "Joy Segunda", "a nuvem recebeu a versão guardada");
  assert.deepEqual(alteracoesGuardadas(b.storage), [], "e ela saiu da lista");
});

for (const [nome, roteiro] of [
  ["1: Firefox aberto e velho; Chrome conclui e envia; Firefox conclui SEM recarregar", async (cloud) => {
    const firefox = await abrir(cloud), chrome = await abrir(cloud);
    const c = concluir(chrome, "p-joy", "chrome-1", "2026-12-31");
    await chrome.engine.flush();
    const f = concluir(firefox, "p-joy", "firefox-1", "2026-12-31");
    await firefox.engine.flush();
    return { navegadores: [chrome, firefox], ids: [c, f] };
  }],
  ["2: Chrome conclui e envia; Firefox recarrega (F5) e conclui", async (cloud) => {
    const firefox0 = await abrir(cloud), chrome = await abrir(cloud);
    const c = concluir(chrome, "p-joy", "chrome-1", "2026-12-31");
    await chrome.engine.flush();
    const firefox = await firefox0.reabrir();
    const f = concluir(firefox, "p-joy", "firefox-1", "2026-12-31");
    await firefox.engine.flush();
    return { navegadores: [chrome, firefox], ids: [c, f] };
  }],
  ["3: Chrome marcou mas ainda não enviou; Firefox recarrega e conclui; Chrome envia", async (cloud) => {
    const firefox0 = await abrir(cloud), chrome = await abrir(cloud);
    const c = concluir(chrome, "p-joy", "chrome-1", "2026-12-31");
    const firefox = await firefox0.reabrir();
    const f = concluir(firefox, "p-joy", "firefox-1", "2026-12-31");
    await firefox.engine.flush();
    await chrome.engine.flush();
    return { navegadores: [chrome, firefox], ids: [c, f] };
  }],
]) {
  test(`(iii) cenário ${nome}: nenhum treino concluído some (registro, frequência, plano, XP) e os painéis ficam coerentes`, async () => {
    const cloud = nuvemCom();
    const { navegadores, ids } = await roteiro(cloud);
    const reabertos = [];
    for (const n of navegadores) reabertos.push(await n.reabrir());
    for (const n of reabertos) { await n.engine.flush(); }
    // depois de recarregar os dois mais uma vez (o envio da junção chega ao outro)
    const finais = [];
    for (const n of reabertos) finais.push(await n.reabrir());
    for (const n of finais) {
      coerentes(n.storage, "p-joy", ids);
      assert.deepEqual(alteracoesGuardadas(n.storage), [], "nada ficou guardado à parte: as duas conclusões entraram");
    }
    assert.equal(cloud.state.docs.get(FREQ).value["p-joy"].length, 2, "a nuvem conta as duas conclusões na frequência");
    assert.equal(cloud.state.docs.get(PLANOS).value["p-joy"].completed.length, 2, "e no plano");
    assert.equal(cloud.state.docs.get(ALUNOS).value.find((x) => x.id === "p-joy").xpTotal, 1800, "e no XP");
  });
}

test("(iv) documento de valor único (perfil do administrador) segue como hoje: a nuvem fica e o valor daqui vai inteiro para a fila", async () => {
  const cloud = nuvemCom({ [ADMIN]: { version: 1, avatarId: "a1" } });
  const a = await abrir(cloud), b = await abrir(cloud);
  a.fachada.setItem(ADMIN, JSON.stringify({ version: 1, avatarId: "a2" }));
  b.fachada.setItem(ADMIN, JSON.stringify({ version: 1, avatarId: "a3" }));
  await a.engine.flush();
  await b.engine.flush();
  assert.equal(cloud.state.docs.get(ADMIN).value.avatarId, "a2");
  const fila = ler(b.storage, SYNC_QUEUE_KEY);
  assert.ok(fila.conflicts.some((c) => c.key === ADMIN && JSON.parse(c.localValue).avatarId === "a3" && c.id === undefined), "o documento inteiro na fila, como antes");
  const guardadas = alteracoesGuardadas(b.storage);
  assert.equal(guardadas.length, 1);
  assert.equal(guardadas[0].documento, ADMIN);
  assert.equal(guardadas[0].alunoId, null);
});

test("(v) fila antiga com conflitos já guardados (documento inteiro) passa a aparecer na tela, sem perda", () => {
  const antigo = JSON.stringify([aluno("p-joy", "Joy antiga")]);
  const storage = memoryStorage({
    [SYNC_QUEUE_KEY]: JSON.stringify({ v: 1, pending: [ALUNOS], conflicts: [{ key: ALUNOS, localValue: antigo, baseVersion: 3, remoteVersion: 4, at: "2026-12-30T01:20:00.000Z" }] }),
    [ALUNOS]: JSON.stringify([aluno("p-joy", "Joy")]),
  });
  const lista = alteracoesGuardadas(storage);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].documento, ALUNOS);
  assert.equal(lista[0].hora, "2026-12-30T01:20:00.000Z");
  assert.match(lista[0].resumo, /Joy antiga/);
  const fila = ler(storage, SYNC_QUEUE_KEY);
  assert.equal(fila.conflicts[0].localValue, antigo, "nada da fila antiga mudou só por listar");
  assert.deepEqual(fila.pending, [ALUNOS]);
});

test("(vi) descartar exige as duas confirmações (a segunda com o nome da chave digitado)", () => {
  const storage = memoryStorage({
    [SYNC_QUEUE_KEY]: JSON.stringify({ v: 1, pending: [], conflicts: [{ key: ADMIN, localValue: "{\"avatarId\":\"a9\"}", at: "2026-12-31T10:00:00.000Z" }] }),
  });
  const [item] = alteracoesGuardadas(storage);
  assert.equal(descartarAlteracaoGuardada(storage, item.id, {}).ok, false, "sem confirmação");
  assert.equal(descartarAlteracaoGuardada(storage, item.id, { confirmado: true }).ok, false, "só a primeira confirmação");
  assert.equal(descartarAlteracaoGuardada(storage, item.id, { confirmado: true, chaveDigitada: "terra-perfil" }).ok, false, "nome errado");
  assert.equal(alteracoesGuardadas(storage).length, 1, "continua guardada");
  assert.equal(descartarAlteracaoGuardada(storage, item.id, { confirmado: true, chaveDigitada: ADMIN }).ok, true);
  assert.deepEqual(alteracoesGuardadas(storage), []);
});

test("reserva do número de remoção: a junção nunca aceita o mesmo número para dois alunos (o 2º a confirmar recebe conflito)", async () => {
  const { excluirAlunoDeVezConfirmado, reservarExclusaoGuardada } = await import("../src/funcionalidades/alunos/arquivo-aluno.mjs");
  const arquivado = (id, name) => aluno(id, name, { active: false, quarantined: true });
  const cloud = fakeCloud({ docs: { [ALUNOS]: [arquivado("p-ana", "Ana Souza"), arquivado("p-caio", "Caio Reis")] } });
  const a = await abrir(cloud), b = await abrir(cloud);
  assert.equal(reservarExclusaoGuardada(a.fachada, "p-ana").numero, 1);
  assert.equal(reservarExclusaoGuardada(b.fachada, "p-caio").numero, 1, "cada computador, sozinho, calcula o 001");
  assert.deepEqual(await a.engine.confirmarEnvio(ALUNOS), { ok: true });
  assert.deepEqual(await b.engine.confirmarEnvio(ALUNOS), { ok: false, motivo: "conflito" }, "a nuvem aceita uma reserva do 001 só");
  const exclusao = await excluirAlunoDeVezConfirmado({ storage: b.fachada, alunoId: "p-caio", agora: "2027-01-01T10:00:00.000Z", confirmar: (k) => b.engine.confirmarEnvio(k) });
  const numeros = (lista) => lista.flatMap((x) => [x.removedNumber, x.removedNumberReserved]).filter((n) => Number.isInteger(n));
  const naNuvem = cloud.state.docs.get(ALUNOS).value;
  assert.equal(new Set(numeros(naNuvem)).size, numeros(naNuvem).length, `números repetidos na nuvem: ${JSON.stringify(numeros(naNuvem))}`);
  assert.equal(new Set(numeros(ler(b.storage, ALUNOS))).size, numeros(ler(b.storage, ALUNOS)).length, "números repetidos no computador B");
  assert.equal(exclusao.aplicado, true, "repetir a exclusão depois do conflito termina, com o próximo número");
  assert.equal(exclusao.numero, 2);
  assert.equal(ler(a.storage, ALUNOS).find((x) => x.id === "p-ana").removedNumberReserved, 1, "a reserva da Ana (aceita primeiro) continua");
  assert.equal(alteracoesGuardadas(b.storage).length, 0, "a reserva recusada não vira «alteração guardada» (é refeita ao repetir)");
});

test("a tela mostra um resumo legível, com o nome do documento, e nunca o PIN", () => {
  const storage = memoryStorage({
    [ALUNOS]: JSON.stringify([aluno("p-ana", "Ana Souza")]),
    [SYNC_QUEUE_KEY]: JSON.stringify({ v: 1, pending: [], conflicts: [
      { key: ALUNOS, id: "p-ana", localValue: JSON.stringify({ ...aluno("p-ana", "Ana S."), pin: "4321", xpTotal: 900 }), at: "2027-01-01T10:00:00.000Z" },
      { key: FREQ, id: "p-ana", localValue: JSON.stringify(["2026-12-30", "2026-12-31"]), at: "2027-01-01T10:00:00.000Z" },
    ] }),
  });
  const [cadastro, frequencia] = alteracoesGuardadas(storage);
  assert.equal(cadastro.titulo, "Cadastro do aluno");
  assert.equal(cadastro.aluno, "Ana Souza");
  assert.ok(!cadastro.resumo.includes("4321"), `o PIN apareceu: ${cadastro.resumo}`);
  assert.ok(cadastro.resumo.includes("Ana S."), cadastro.resumo);
  assert.ok(!cadastro.resumo.includes("{"), `resumo em JSON: ${cadastro.resumo}`);
  assert.equal(frequencia.titulo, "Frequência");
  assert.ok(frequencia.resumo.includes("30/12/2026"), frequencia.resumo);
});

test("item 7C: as listas de treinos e de exercícios têm o mesmo nome que na tela de origem; a chave técnica não muda", () => {
  const usaEx1 = { id: "w1", name: "Treino A", blocks: [{ exercises: [{ id: "ex-1", name: "Agachamento" }] }] };
  const valores = { "terra-treinos-quarentena-v1": [{ workout: usaEx1, archivedAt: "2026-12-01" }], "terra-treinos-arquivados-v1": { w1: usaEx1 } };
  const titulo = (key) => alteracoesGuardadas(memoryStorage({ [SYNC_QUEUE_KEY]: JSON.stringify({ v: 1, pending: [], conflicts: [{ key, localValue: "[]", at: "2027-01-01T10:00:00.000Z" }] }) }))[0];
  for (const [key, valor] of Object.entries(valores)) {
    // o nome que a tela de Exercícios usa para dizer onde o exercício está guardado
    const [naTela] = referenciasExercicioGuardadas(memoryStorage({ [key]: JSON.stringify(valor) }), "ex-1");
    assert.equal(titulo(key).titulo, naTela, key);
    assert.equal(titulo(key).documento, key, "a confirmação digitada continua com o nome técnico");
  }
  assert.equal(titulo("terra-treinos-quarentena-v1").titulo, "Treinos ocultos");
  assert.equal(titulo("terra-treinos-arquivados-v1").titulo, "Treinos arquivados", "outra lista: a cópia de cada treino já removido");
  assert.equal(titulo("terra-exercicios-quarentena-v1").titulo, "Exercícios aposentados");
});

test("E1: cada item traz também a versão que vale agora, com o mesmo resumo, e nunca o PIN", () => {
  const catalogo = [{ id: "e1", name: "Agachamento" }, { id: "e2", name: "Remada" }];
  const item = (extra) => ({ at: "2027-01-01T10:00:00.000Z", ...extra });
  const storage = memoryStorage({
    [ALUNOS]: JSON.stringify([aluno("p-ana", "Ana Souza", { nickname: "Aninha", pin: "1357", xpTotal: 300 })]),
    [FREQ]: JSON.stringify({ "p-ana": ["2026-12-29"] }),
    [ADMIN]: JSON.stringify({ version: 1, avatarId: "master-rr", pin: "8642" }),
    "terra-exercicios-catalogo": JSON.stringify(catalogo),
    "terra-conquistas-inventario-v1": "{ilegível",
    [SYNC_QUEUE_KEY]: JSON.stringify({ v: 1, pending: [], conflicts: [
      item({ key: ALUNOS, id: "p-ana", localValue: JSON.stringify({ ...aluno("p-ana", "Ana S."), pin: "4321", xpTotal: 900 }) }),
      item({ key: FREQ, id: "p-ana", localValue: JSON.stringify(["2026-12-30", "2026-12-31"]) }),
      item({ key: "terra-exercicios-catalogo", localValue: JSON.stringify(catalogo.slice(0, 1)) }), // fila antiga: documento inteiro
      item({ key: ALUNOS, id: "p-bia", localValue: JSON.stringify(aluno("p-bia", "Bia")) }), // o outro computador a tirou da lista
      item({ key: ADMIN, localValue: JSON.stringify({ version: 1, avatarId: "a9", pin: "9753" }) }),
      item({ key: PLANOS, id: "p-ana", localValue: JSON.stringify(plano()) }), // este computador não tem o documento
      item({ key: "terra-conquistas-inventario-v1", id: "p-ana", localValue: JSON.stringify({ practitionerId: "p-ana", items: [] }) }),
    ] }),
  });
  const [cadastro, frequencia, inteiro, tirada, admin, semDocumento, ilegivel] = alteracoesGuardadas(storage);
  assert.equal(cadastro.resumoAtual, "Nome: Ana Souza · Apelido: Aninha · Nível: 1 · XP total: 300");
  assert.equal(frequencia.resumoAtual, "Datas: 29/12/2026");
  assert.equal(inteiro.inteiro, true);
  assert.equal(inteiro.resumo, "1 item: Agachamento");
  assert.equal(inteiro.resumoAtual, "2 itens: Agachamento, Remada");
  assert.equal(tirada.resumoAtual, "Não existe na versão atual");
  assert.equal(admin.resumoAtual, admin.resumo, "o mesmo resumo dos dois lados (só informações que podem aparecer)");
  assert.equal(semDocumento.resumoAtual, "versão atual indisponível");
  assert.equal(ilegivel.resumoAtual, "versão atual indisponível");
  for (const x of alteracoesGuardadas(storage)) assert.doesNotMatch(`${x.resumo} ${x.resumoAtual}`, /1357|4321|8642|9753/, `PIN apareceu em ${x.titulo}`);
  // a versão atual e a guardada, se fossem a mesma, teriam o mesmo texto (uma função só)
  storage.setItem(FREQ, JSON.stringify({ "p-ana": ["2026-12-30", "2026-12-31"] }));
  const igual = alteracoesGuardadas(storage)[1];
  assert.equal(igual.resumoAtual, igual.resumo);
});

test("«Usar esta versão» de um aluno com reserva de número já usada por outro: não repete o número", () => {
  const ana = aluno("p-ana", "Ana", { quarantined: true, removedNumberReserved: 1 });
  const caioGuardado = aluno("p-caio", "Caio R.", { quarantined: true, removedNumberReserved: 1 });
  const storage = memoryStorage({
    [ALUNOS]: JSON.stringify([ana, aluno("p-caio", "Caio", { quarantined: true })]),
    [SYNC_QUEUE_KEY]: JSON.stringify({ v: 1, pending: [], conflicts: [{ key: ALUNOS, id: "p-caio", localValue: JSON.stringify(caioGuardado), at: "2027-01-01T10:00:00.000Z" }] }),
  });
  const [item] = alteracoesGuardadas(storage);
  assert.deepEqual(usarAlteracaoGuardada(storage, item.id, CONFIRMA(item)), { ok: true });
  const lista = ler(storage, ALUNOS);
  assert.equal(lista.find((x) => x.id === "p-caio").name, "Caio R.", "a versão guardada foi aplicada");
  assert.equal(lista.find((x) => x.id === "p-caio").removedNumberReserved, undefined, "sem o número que a Ana já reservou");
  assert.equal(lista.find((x) => x.id === "p-ana").removedNumberReserved, 1);
});

test("o aviso da barra some quando não sobra nenhuma alteração guardada", async () => {
  const { syncStatusMessage, AVISO_ALTERACOES_GUARDADAS } = await import("../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs");
  assert.equal(syncStatusMessage({ state: "synced", notices: [AVISO_ALTERACOES_GUARDADAS], savedConflicts: 1 }), AVISO_ALTERACOES_GUARDADAS);
  assert.equal(syncStatusMessage({ state: "synced", notices: [AVISO_ALTERACOES_GUARDADAS], savedConflicts: 0 }), "", "sem itens, sem aviso");
  assert.equal(syncStatusMessage({ state: "synced", notices: [], savedConflicts: 2 }), AVISO_ALTERACOES_GUARDADAS, "itens de uma abertura anterior também avisam");
});

test("a cópia da base tem teto: documento enorme não ocupa o espaço que o app precisa (conflito nele volta ao jeito antigo)", async () => {
  const { SYNC_BASE_VALORES_KEY, LIMITE_BASE_VALORES } = await import("../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs");
  const enorme = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`p-${i}`, "x".repeat(Math.ceil(LIMITE_BASE_VALORES / 30))]));
  const cloud = fakeCloud({ docs: { [ALUNOS]: [aluno("p-ana", "Ana")], "terra-exercicios-notas": enorme } });
  const n = await abrir(cloud);
  const guardado = n.storage.getItem(SYNC_BASE_VALORES_KEY) || "";
  assert.ok(guardado.length <= LIMITE_BASE_VALORES, `a base ocupou ${guardado.length} caracteres`);
  assert.ok(guardado.includes("terra-alunos"), "documento pequeno continua com base (a junção funciona nele)");
});

// ---- achados do revisor novo do diff (01/01/2027) ----
test("revisor 2: sem base da parte (migração nome -> id nos dois lados, ou documento criado nos dois) a frequência não conta em dobro", async () => {
  const { juntarDocumento } = await import("../src/funcionalidades/nuvem/juncao-documentos.mjs");
  const J = JSON.stringify, freq = (b, l, r) => JSON.parse(juntarDocumento(FREQ, b === null ? null : J(b), J(l), J(r)).raw);
  // os dois mudaram pendentesPorNome.Ana para a-ana; aqui também entrou um treino novo
  assert.deepEqual(freq({ pendentesPorNome: { Ana: ["2026-12-01", "2026-12-02"] } }, { "a-ana": ["2026-12-01", "2026-12-02", "2026-12-03"] }, { "a-ana": ["2026-12-01", "2026-12-02"] })["a-ana"], ["2026-12-01", "2026-12-02", "2026-12-03"]);
  // a nuvem não tinha o documento e as duas abas o criaram com o mesmo começo
  assert.deepEqual(freq(null, { "a-ana": ["d1", "d2", "d3"] }, { "a-ana": ["d1", "d2"] })["a-ana"], ["d1", "d2", "d3"]);
});

test("revisor 3: os dois lados ligam (ou desligam) a mesma conquista especial: o XP conta uma vez só", async () => {
  const { juntarDocumento } = await import("../src/funcionalidades/nuvem/juncao-documentos.mjs");
  const J = JSON.stringify, sid = "xp-reward-v1:special:a-ana:s1", w9 = "xp-reward-v1:workout:a-ana:w9";
  const xp = (b, l, r) => JSON.parse(juntarDocumento(ALUNOS, J([b]), J([l]), J([r])).raw)[0].xpTotal;
  const pb = { id: "a-ana", name: "Ana", xpTotal: 10000, level: 5, xpBalance: 0, xpRewardIds: [sid], activeSpecialXpRewardIds: [] };
  assert.equal(xp(pb, { ...pb, xpTotal: 13000, activeSpecialXpRewardIds: [sid] }, { ...pb, xpTotal: 13900, xpRewardIds: [sid, w9], activeSpecialXpRewardIds: [sid] }), 13900, "ligada nos dois");
  const pb2 = { ...pb, xpTotal: 13000, activeSpecialXpRewardIds: [sid] };
  assert.equal(xp(pb2, { ...pb2, xpTotal: 10000, activeSpecialXpRewardIds: [] }, { ...pb2, xpTotal: 10900, xpRewardIds: [sid, w9], activeSpecialXpRewardIds: [] }), 10900, "desligada nos dois");
});

test("revisor 1: «Usar esta versão» aplica só o que a versão guardada mudou; o que mudou depois neste computador fica", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [aluno("p-ana", "Ana")] } });
  const n = await abrir(cloud);
  cloud.other.setDoc(ALUNOS, [aluno("p-ana", "Ana Maria")]);
  n.fachada.setItem(ALUNOS, JSON.stringify([aluno("p-ana", "Ana Paula")]));
  await n.engine.flush();
  assert.equal(ler(n.storage, ALUNOS)[0].name, "Ana Maria");
  // depois do conflito, a Ana treina neste computador (XP e recompensa novos)
  const w2 = "xp-reward-v1:workout:p-ana:w2";
  n.fachada.setItem(ALUNOS, JSON.stringify([{ ...ler(n.storage, ALUNOS)[0], xpTotal: 900, xpBalance: 900, xpRewardIds: [w2] }]));
  await n.engine.flush();
  const [item] = alteracoesGuardadas(n.storage);
  assert.equal(usarAlteracaoGuardada(n.fachada, item.id).motivo, "falta-confirmar", "E3: sem confirmação não aplica");
  assert.equal(usarAlteracaoGuardada(n.fachada, item.id, { confirmado: true }).motivo, "nome-diferente", "E3: só a primeira confirmação não aplica");
  assert.equal(alteracoesGuardadas(n.storage).length, 1, "E3: o item continua guardado");
  assert.deepEqual(usarAlteracaoGuardada(n.fachada, item.id, CONFIRMA(item)), { ok: true });
  await n.engine.flush();
  for (const [onde, ana] of [["aqui", ler(n.storage, ALUNOS)[0]], ["na nuvem", cloud.state.docs.get(ALUNOS).value[0]]]) {
    assert.equal(ana.name, "Ana Paula", `${onde}: a versão guardada passou a valer`);
    assert.equal(ana.xpTotal, 900, `${onde}: o XP ganho depois não sumiu`);
    assert.deepEqual(ana.xpRewardIds, [w2], `${onde}: a recompensa ganha depois não sumiu`);
  }
});
