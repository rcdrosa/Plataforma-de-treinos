// Planeta Terrinha: "Sair › Reiniciar partida" (src/funcionalidades/kids/reinicio.mjs), com a nuvem falsa
// (tests/helpers/fake-cloud.mjs) pelo MESMO adaptador do site. Tudo ou nada por criança: se o abandono de uma não grava,
// ela fica com a sessão de antes e as outras reiniciam; a sessão nova só existe depois de a antiga estar gravada.
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSupabaseKids } from "./helpers/fake-cloud.mjs";
import { criarRepositorioKids, remotoKidsSupabase } from "../src/funcionalidades/kids/repositorio-kids.mjs";
import { confirmarDado, criarSessao } from "../src/funcionalidades/kids/sessao.mjs";
import { adicionarAba, criarGrupo } from "../src/funcionalidades/kids/abas.mjs";
import { reiniciarSessoes, sessoesParaReiniciar, trocarNoGrupo } from "../src/funcionalidades/kids/reinicio.mjs";

const T0 = Date.UTC(2026, 11, 23, 14, 0, 0);
const treino = { id: "11111111-1111-4111-8111-111111111111", nome: "Treino Dois", nevoa: 15, itens: [{ nome: "Agachamento", medida: "repeticoes", quantidade: 10 }, { nome: "Polichinelo", medida: "repeticoes", quantidade: 12 }] };
const lia = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", nome: "Lia", personagem: "unicornio" };
const teo = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", nome: "Téo", personagem: "unicornio-azul" };
const FILA_LIA = "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1";
const FILA_TEO = "f2f2f2f2-f2f2-4f2f-8f2f-f2f2f2f2f2f2";

function emJogo(id, praticante, filaItemId) {
  const s = confirmarDado(criarSessao({ id, praticante, treino, filaItemId, opcoes: { velocidade: 90 }, semente: 7 }), T0);
  // andou no mapa e abriu névoa: o reinício volta tudo ao começo
  s.mapa = { ...s.mapa, cena: "floresta", x: 300, y: 300, visitadas: { vila: true, floresta: true } };
  s.mapa.nevoas.vila.fill(1);
  return s;
}
let n = 0;
const novoId = () => `cccccccc-cccc-4ccc-8ccc-00000000000${++n}`;

test("reiniciar: o abandono da Lia não grava -> ela fica como estava; o Téo reinicia com o mesmo treino e item da fila", async () => {
  const nuvem = fakeSupabaseKids();
  const remoto = remotoKidsSupabase(nuvem.supabase);
  const inserir = remoto.inserirSessao;
  remoto.inserirSessao = (linha) => (linha.praticante_id === lia.id ? Promise.reject(Object.assign(new Error("Failed to fetch"), { tipo: "rede" })) : inserir(linha));
  const repo = criarRepositorioKids(remoto);
  const sLia = emJogo("dddddddd-dddd-4ddd-8ddd-000000000001", lia, FILA_LIA);
  const sTeo = emJogo("dddddddd-dddd-4ddd-8ddd-000000000002", teo, FILA_TEO);
  // as duas tinham partida salva
  await repo.salvarPartida(sLia, T0 + 1000);
  await repo.salvarPartida(sTeo, T0 + 1000);
  let g = adicionarAba(adicionarAba(criarGrupo(), sLia, T0), sTeo, T0);

  const r = await reiniciarSessoes({ sessoes: sessoesParaReiniciar(g), repo, agora: T0 + 60_000, novoId, novaSemente: () => 99 });
  assert.deepEqual(r.falhas.map((f) => f.sessao.id), [sLia.id], "a Lia falhou");
  assert.deepEqual(r.trocas.map((t) => t.antiga.id), [sTeo.id], "o Téo reiniciou");

  // no banco: só o abandono do Téo, com o item da fila dele (o abandono não conclui: a fila não anda)
  const linhas = [...nuvem.state.tabelas.kids_sessoes.values()];
  assert.deepEqual(linhas.map((l) => [l.id, l.resultado, l.fila_item_id]), [[sTeo.id, "abandonada", FILA_TEO]]);
  // a partida salva do Téo foi descartada; a da Lia continua lá (nada mudou para ela)
  assert.equal(nuvem.state.tabelas.kids_partidas_salvas.get(teo.id)?.estado ?? null, null);
  assert.ok(nuvem.state.tabelas.kids_partidas_salvas.get(lia.id)?.estado, "a partida da Lia não foi tocada");

  // a sessão nova do Téo: mesmo treino, item da fila, bichinho e opções; dado novo, mapa e névoa do zero
  const nova = r.trocas[0].nova;
  assert.notEqual(nova.id, sTeo.id);
  assert.equal(nova.fase, "dado");
  assert.deepEqual(nova.treino, sTeo.treino);
  assert.equal(nova.filaItemId, FILA_TEO);
  assert.deepEqual(nova.praticante, teo);
  assert.equal(nova.opcoes.velocidade, 90);
  assert.equal(nova.mapa.cena, "vila");
  assert.deepEqual(nova.mapa.visitadas, { vila: true });
  assert.ok(nova.mapa.nevoas.vila.every((c) => c === 0), "névoa do zero"); assert.ok(sTeo.mapa.nevoas.vila.every((c) => c === 1));
  assert.deepEqual(nova.estados, {});
  assert.equal(nova.inicio, null);

  // no grupo: o Téo trocou de sessão no mesmo lugar; a Lia continua com a sessão de antes (as duas nunca juntas)
  g = trocarNoGrupo(g, r.trocas);
  assert.deepEqual(g.abas.map((s) => s.id), [sLia.id, nova.id]);
  assert.equal(g.ativa, nova.id, "a aba da frente continua a da frente");
  assert.equal(g.abas.some((s) => s.id === sTeo.id), false, "a sessão antiga do Téo não roda mais");

  // "Tentar de novo" (a rede voltou): só a Lia, e ela reinicia
  remoto.inserirSessao = inserir;
  const r2 = await reiniciarSessoes({ sessoes: g.abas.filter((s) => r.falhas.some((f) => f.sessao.id === s.id)), repo, agora: T0 + 120_000, novoId, novaSemente: () => 98 });
  assert.equal(r2.falhas.length, 0);
  g = trocarNoGrupo(g, r2.trocas);
  assert.deepEqual([...nuvem.state.tabelas.kids_sessoes.values()].map((l) => [l.praticante_id, l.resultado]).sort(), [[lia.id, "abandonada"], [teo.id, "abandonada"]]);
  assert.ok(g.abas.every((s) => s.fase === "dado"), "as duas recomeçam no dado");
  assert.equal(g.inicio, null, "o tempo total do grupo recomeça no próximo OK do dado");
});

test("reiniciar: a conclusão já terminada não reinicia; antes do OK do dado não há abandono a gravar", async () => {
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  const noDado = criarSessao({ id: "eeeeeeee-eeee-4eee-8eee-000000000001", praticante: lia, treino, filaItemId: FILA_LIA, semente: 3 });
  const fim = { ...emJogo("eeeeeeee-eeee-4eee-8eee-000000000002", teo, FILA_TEO), fase: "fim" };
  const g = adicionarAba(adicionarAba(criarGrupo(), noDado, T0), fim, T0);
  assert.deepEqual(sessoesParaReiniciar(g).map((s) => s.id), [noDado.id]);
  const r = await reiniciarSessoes({ sessoes: sessoesParaReiniciar(g), repo, agora: T0, novoId, novaSemente: () => 5 });
  assert.equal(r.trocas.length, 1);
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 0, "nada a gravar antes do OK do dado");
});

test("reiniciar: a conferência do banco falha -> lança e nada muda para ninguém", async () => {
  const nuvem = fakeSupabaseKids();
  nuvem.state.offline = true;
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  const s = emJogo("ffffffff-ffff-4fff-8fff-000000000001", lia, FILA_LIA);
  await assert.rejects(reiniciarSessoes({ sessoes: [s], repo, agora: T0, novoId, novaSemente: () => 1 }));
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 0);
});
