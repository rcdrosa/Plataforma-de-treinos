// Jogo Kids: gravação das crianças e das sessões (risco alto). Ensaio com o Supabase falso
// (tests/helpers/fake-cloud.mjs: fakeSupabaseKids), passando pelo MESMO adaptador que o site usa com o supabase-js.
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSupabaseKids, memoryStorage } from "./helpers/fake-cloud.mjs";
import { criarRepositorioKids, remotoKidsLocal, remotoKidsSupabase, validarNomePraticante } from "../src/funcionalidades/kids/repositorio-kids.mjs";
import { registroDaSessao, registroDoAbandono, resumoDasSessoes } from "../src/funcionalidades/kids/registro-sessao.mjs";
import { concluirSessao, confirmarDado, criarSessao, entrarParada, reservarExercicio, terminarParada } from "../src/funcionalidades/kids/sessao.mjs";

const T0 = Date.UTC(2026, 11, 21, 14, 0, 0);
const treino = { id: "11111111-1111-4111-8111-111111111111", nome: "Treino de sábado", nevoa: 15, itens: [{ tipo: "Força", exercicio: "Agachamento", repeticoes: 10 }, { tipo: "Agilidade", exercicio: "Polichinelo", repeticoes: 20 }, { tipo: "Força", exercicio: "Remada", repeticoes: 8 }] };
const lia = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", nome: "Lia", personagem: "unicornio" };
const teo = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", nome: "Téo", personagem: "unicornio-azul" };

/** Joga uma sessão inteira: tudo feito e conversa com o Professor Terra. */
function sessaoTerminada(id, praticante, semente, monstroVence = false) {
  let s = confirmarDado(criarSessao({ id, praticante, treino, semente }), T0);
  s.tempoAtivoMs = 0;
  for (const [i, p] of s.missao.paradas.entries()) {
    s = entrarParada(s, p.id);
    if (p.tipo !== "figurinha") s = reservarExercicio(s);
    s = terminarParada(s, p.tipo === "bau" ? "aberto" : p.tipo === "monstro" ? (monstroVence ? "foi-embora" : "derrotado") : "achada", T0 + (i + 1) * 60_000);
  }
  return concluirSessao(s, T0 + 25 * 60_000);
}

test("registro da sessão: criança certa, treino, tempos em segundos, contagens e eventos", () => {
  const s = sessaoTerminada("cccccccc-cccc-4ccc-8ccc-cccccccccccc", lia, 42);
  const r = registroDaSessao(s);
  assert.equal(r.id, s.id);
  assert.equal(r.praticante_id, lia.id);
  assert.equal(r.treino_id, treino.id);
  assert.equal(r.inicio, new Date(T0).toISOString());
  assert.equal(r.fim, new Date(T0 + 25 * 60_000).toISOString());
  assert.equal(r.tempo_total_s, 25 * 60);
  assert.equal(r.tempo_ativo_s, 25 * 60);
  assert.equal(r.baus_abertos, s.missao.baus);
  assert.equal(r.monstros_total, s.missao.monstros);
  assert.equal(r.monstros_derrotados, s.missao.monstros);
  assert.equal(r.figurinha, true);
  assert.equal(r.missao.dado, s.missao.dado);
  assert.equal(r.eventos.at(-1).tipo, "professor");
  assert.throws(() => registroDaSessao(confirmarDado(criarSessao({ id: "x", praticante: lia, treino, semente: 1 }), T0)), /não terminou/);
});

test("duplo clique: salvar a mesma sessão duas vezes ao mesmo tempo grava UMA vez, na criança certa", async () => {
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  const s = sessaoTerminada("cccccccc-cccc-4ccc-8ccc-cccccccccccc", lia, 42);
  const [a, b] = await Promise.all([repo.salvarSessao(s), repo.salvarSessao(s)]);
  assert.deepEqual([a.ok, b.ok], [true, true]);
  assert.equal(nuvem.gravacoes("kids_sessoes").length, 1, nuvem.state.chamadas.join("\n"));
  assert.match(nuvem.gravacoes("kids_sessoes")[0], /:id:ignora$/, "upsert pelo id, sem sobrescrever");
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 1);
  assert.equal(nuvem.state.tabelas.kids_sessoes.get(s.id).praticante_id, lia.id);
  // de novo depois de salvo: não grava de novo
  await repo.salvarSessao(s);
  assert.equal(nuvem.gravacoes("kids_sessoes").length, 1);
});

test("recarregou a página no meio (outro repositório, mesma sessão): o banco ignora o id repetido e não duplica", async () => {
  const nuvem = fakeSupabaseKids();
  const s = sessaoTerminada("cccccccc-cccc-4ccc-8ccc-cccccccccccc", lia, 42);
  await criarRepositorioKids(remotoKidsSupabase(nuvem.supabase)).salvarSessao(s);
  const outra = { ...s, monstrosQueNaoExistem: 99 };
  await criarRepositorioKids(remotoKidsSupabase(nuvem.supabase)).salvarSessao(outra);
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 1);
  assert.equal(nuvem.state.tabelas.kids_sessoes.get(s.id).monstros_derrotados, s.missao.monstros);
});

test("duas crianças: cada sessão no praticante certo, e o resumo de cada uma soma só as dela", async () => {
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  await repo.criarPraticante(lia); await repo.criarPraticante(teo);
  const s1 = sessaoTerminada("cccccccc-cccc-4ccc-8ccc-cccccccccccc", lia, 42);
  const s2 = sessaoTerminada("dddddddd-dddd-4ddd-8ddd-dddddddddddd", teo, 4242, true);
  const s3 = sessaoTerminada("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", lia, 7);
  await Promise.all([repo.salvarSessao(s1), repo.salvarSessao(s2), repo.salvarSessao(s3)]);
  const linhas = [...nuvem.state.tabelas.kids_sessoes.values()];
  assert.deepEqual(linhas.map((l) => [l.id, l.praticante_id]).sort(), [[s1.id, lia.id], [s2.id, teo.id], [s3.id, lia.id]].sort());
  const rl = await repo.resumoDe(lia.id);
  assert.equal(rl.sessoes, 2);
  assert.equal(rl.monstrosDerrotados, s1.missao.monstros + s3.missao.monstros);
  assert.equal(rl.bausAbertos, s1.missao.baus + s3.missao.baus);
  assert.equal(rl.figurinhas, 2);
  assert.equal(rl.horas, (2 * 25 * 60) / 3600);
  const rt = await repo.resumoDe(teo.id);
  assert.equal(rt.sessoes, 1);
  assert.equal(rt.monstrosDerrotados, 0, "monstro que foi embora não conta");
  assert.deepEqual(resumoDasSessoes([]), { sessoes: 0, monstrosDerrotados: 0, bausAbertos: 0, figurinhas: 0, horas: 0 });
});

test("falha de rede: avisa e não marca como salva; tentar de novo grava uma vez", async () => {
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  const s = sessaoTerminada("cccccccc-cccc-4ccc-8ccc-cccccccccccc", lia, 42);
  nuvem.state.offline = true;
  await assert.rejects(repo.salvarSessao(s), (e) => e.tipo === "rede");
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 0);
  nuvem.state.offline = false;
  const r = await repo.salvarSessao(s);
  assert.equal(r.ok, true);
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 1);
});

test("sessão da equipe caiu: erro claro de login, nada gravado", async () => {
  const nuvem = fakeSupabaseKids({ autenticado: false });
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  await assert.rejects(repo.salvarSessao(sessaoTerminada("cccccccc-cccc-4ccc-8ccc-cccccccccccc", lia, 42)), (e) => e.tipo === "sessao");
  await assert.rejects(repo.listarPraticantes(), (e) => e.tipo === "sessao");
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 0);
});

test("sessão que não terminou não é gravada", async () => {
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  const s = confirmarDado(criarSessao({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", praticante: lia, treino, semente: 1 }), T0);
  await assert.rejects(repo.salvarSessao(s), /não terminou/);
  assert.equal(nuvem.gravacoes("kids_sessoes").length, 0);
});

test("praticante: só nome ou apelido (LGPD); criar duas vezes com o mesmo id não duplica", async () => {
  assert.equal(validarNomePraticante("  Lia  "), "Lia");
  assert.equal(validarNomePraticante("Ana Clara"), "Ana Clara");
  for (const ruim of ["", "   ", "a".repeat(31), "lia@email.com", "123.456.789-00", "Lia 11 99999-9999"]) {
    assert.throws(() => validarNomePraticante(ruim), /nome/i, ruim);
  }
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  await Promise.all([repo.criarPraticante(lia), repo.criarPraticante(lia)]);
  assert.equal(nuvem.state.tabelas.kids_praticantes.size, 1);
  const lista = await repo.listarPraticantes();
  assert.deepEqual(lista.map((p) => [p.id, p.nome, p.personagem]), [[lia.id, "Lia", "unicornio"]]);
  assert.equal(nuvem.state.tabelas.kids_praticantes.get(lia.id).temporada, 1);
});

test("treinos: salvar e listar (reutilizáveis); editar o mesmo id troca o conteúdo", async () => {
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  await repo.salvarTreino(treino);
  await repo.salvarTreino({ ...treino, nome: "Treino de sábado (novo)" });
  const lista = await repo.listarTreinos();
  assert.equal(lista.length, 1);
  assert.equal(lista[0].nome, "Treino de sábado (novo)");
  // Planeta Terrinha (D3): o treino antigo { tipo, exercicio, repeticoes } é gravado e lido no formato novo, e desde os
  // blocos (relato de 23/12/2026 02:26) cada exercício vira um bloco de 1 exercício e 1 série
  assert.deepEqual(lista[0].itens, treino.itens.map((it) => ({ tipo: "bloco", series: 1, modo: "voltas", exercicios: [{ exercicio_id: null, nome: it.exercicio, medida: "repeticoes", quantidade: it.repeticoes }] })));
  assert.deepEqual(nuvem.state.tabelas.kids_treinos.get(treino.id).itens, lista[0].itens, "no banco, só o formato novo");
  assert.equal(lista[0].nevoa, 15);
  await assert.rejects(repo.salvarTreino({ ...treino, id: "t2", itens: [] }), /pelo menos 1 bloco/);
});

test("modo local (sem nuvem): mesmas regras, gravando no appStorage nas chaves terra-kids-*", async () => {
  const storage = memoryStorage();
  const repo = criarRepositorioKids(remotoKidsLocal(storage));
  await repo.criarPraticante(lia);
  await repo.salvarTreino(treino);
  const s = sessaoTerminada("cccccccc-cccc-4ccc-8ccc-cccccccccccc", lia, 42);
  await Promise.all([repo.salvarSessao(s), repo.salvarSessao(s)]);
  await criarRepositorioKids(remotoKidsLocal(storage)).salvarSessao(s);
  const sessoes = JSON.parse(storage.getItem("terra-kids-sessoes-v1"));
  assert.equal(sessoes.length, 1);
  assert.equal(sessoes[0].praticante_id, lia.id);
  assert.deepEqual(Object.keys(storage.dump()).sort(), ["terra-kids-praticantes-v1", "terra-kids-sessoes-v1", "terra-kids-treinos-v1"]);
  assert.equal((await repo.resumoDe(lia.id)).sessoes, 1);
});

test("backup: as chaves do jogo (terra-kids-*) estão classificadas; o backup não para com 'chave não classificada'", async () => {
  const { auditLocalStorage } = await import("../src/funcionalidades/backup/exportacao-backup.mjs");
  const { CHAVES_LOCAIS } = await import("../src/funcionalidades/kids/repositorio-kids.mjs");
  const { CHAVE_JOGO } = await import("../src/funcionalidades/kids/abas.mjs");
  const storage = memoryStorage();
  for (const chave of [...Object.values(CHAVES_LOCAIS), CHAVE_JOGO]) storage.setItem(chave, "[]");
  assert.doesNotThrow(() => auditLocalStorage(storage));
});

// ---- Planeta Terrinha (Fase 1c): resultado da sessão, item da fila e abandono

/** Termina as paradas que faltam (para ter uma sessão que pode falar com o Professor). */
function jogarTudo(s) {
  for (const p of s.missao.paradas) {
    if (s.estados[p.id]?.feita) continue;
    s = entrarParada(s, p.id);
    if (p.tipo !== "figurinha") s = reservarExercicio(s);
    s = terminarParada(s, p.tipo === "bau" ? "aberto" : p.tipo === "monstro" ? "derrotado" : "achada", T0 + 8 * 60_000);
  }
  return s;
}

test("sessão concluída leva resultado 'concluida' e o item da fila (fila_item_id); sem fila, fila_item_id null", () => {
  const s = sessaoTerminada("cccccccc-cccc-4ccc-8ccc-cccccccccccc", lia, 42);
  const semFila = registroDaSessao(s);
  assert.equal(semFila.resultado, "concluida");
  assert.equal(semFila.fila_item_id, null);
  const comFila = registroDaSessao({ ...s, filaItemId: "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1" });
  assert.equal(comFila.fila_item_id, "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1");
  assert.equal(comFila.resultado, "concluida");
});

test("abandono: antes do OK do dado não grava nada; depois, a linha é 'abandonada', com o fim na hora do abandono e o que foi feito até ali", () => {
  const nova = criarSessao({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", praticante: lia, treino, semente: 42 });
  assert.equal(registroDoAbandono(nova, T0 + 60_000), null, "antes do OK do dado: nada");
  let s = { ...confirmarDado(nova, T0), filaItemId: "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1" };
  const [p1, p2] = s.missao.paradas.filter((p) => p.tipo !== "figurinha");
  for (const [i, p] of [p1, p2].entries()) {
    s = entrarParada(s, p.id); s = reservarExercicio(s);
    s = terminarParada(s, p.tipo === "bau" ? "aberto" : "derrotado", T0 + (i + 1) * 60_000);
  }
  const agora = T0 + 7 * 60_000;
  const r = registroDoAbandono(s, agora);
  assert.equal(r.resultado, "abandonada");
  assert.equal(r.id, s.id, "o id da sessão: abandonar duas vezes não duplica");
  assert.equal(r.fila_item_id, "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1");
  assert.equal(r.praticante_id, lia.id);
  assert.equal(r.inicio, new Date(T0).toISOString());
  assert.equal(r.fim, new Date(agora).toISOString());
  assert.equal(r.tempo_total_s, 7 * 60);
  assert.equal(r.tempo_ativo_s, 7 * 60, "o relógio que estava correndo entra no tempo ativo");
  assert.equal(r.baus_abertos, [p1, p2].filter((p) => p.tipo === "bau").length);
  assert.equal(r.monstros_derrotados, [p1, p2].filter((p) => p.tipo === "monstro").length);
  assert.equal(r.monstros_total, s.missao.monstros);
  assert.equal(r.figurinha, false);
  assert.equal(r.eventos.length, 2);
  assert.equal(r.missao.treino.nome, treino.nome);
  // relógio pausado (aba de trás): conta só o tempo ativo
  const pausada = { ...s, tempoAtivoMs: 120_000, ativoDesde: null };
  assert.equal(registroDoAbandono(pausada, agora).tempo_ativo_s, 120);
  // sessão terminada não é abandono (ela grava como concluída)
  const terminada = concluirSessao(jogarTudo(s), agora);
  assert.equal(terminada.fase, "fim");
  assert.equal(registroDoAbandono(terminada, agora + 1000), null);
});

test("abandono gravado pelo repositório: uma linha só (duplo clique), e não marca nada como concluído", async () => {
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  const s = { ...confirmarDado(criarSessao({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", praticante: lia, treino, semente: 42 }), T0), filaItemId: "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1" };
  const [a, b] = await Promise.all([repo.abandonarSessao(s, T0 + 60_000), repo.abandonarSessao(s, T0 + 61_000)]);
  assert.deepEqual([a.ok, b.ok], [true, true]);
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 1);
  assert.equal(nuvem.state.tabelas.kids_sessoes.get(s.id).resultado, "abandonada");
  const antes = criarSessao({ id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", praticante: lia, treino, semente: 1 });
  assert.deepEqual(await repo.abandonarSessao(antes, T0), { ok: true, nadaAGravar: true });
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 1);
});
