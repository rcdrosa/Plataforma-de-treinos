// Planeta Terrinha: "Sair" por criança (src/funcionalidades/kids/saida.mjs; relato de 23/12/2026 02:33).
// Regras puras do grupo (escolher, tirar só as escolhidas, aba da frente, relógio, grupo vazio) e o efeito no banco
// nos DOIS adaptadores: o Supabase falso (tests/helpers/fake-cloud.mjs) e o local (appStorage em memória, vazio).
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSupabaseKids, memoryStorage } from "./helpers/fake-cloud.mjs";
import { criarRepositorioKids, remotoKidsLocal, remotoKidsSupabase } from "../src/funcionalidades/kids/repositorio-kids.mjs";
import { confirmarDado, criarSessao } from "../src/funcionalidades/kids/sessao.mjs";
import { adicionarAba, ativarAba, criarGrupo, pausarTudo, tirarAba } from "../src/funcionalidades/kids/abas.mjs";
import { abasQuePodemSair, continuarAbas, encerrarAbas, erroDasFalhas, escolherAbas, ninguemSobrou, tirarAbas } from "../src/funcionalidades/kids/saida.mjs";

const T0 = Date.UTC(2026, 11, 24, 9, 0, 0);
const treino = { id: "11111111-1111-4111-8111-111111111111", nome: "Treino Um", nevoa: 15, itens: [{ nome: "Agachamento", medida: "repeticoes", quantidade: 10 }] };
const ana = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", nome: "Ana", personagem: "unicornio" };
const beto = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", nome: "Beto", personagem: "unicornio-azul" };
const caio = { id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", nome: "Caio", personagem: "unicornio" };
const emJogo = (id, praticante) => confirmarDado(criarSessao({ id, praticante, treino, filaItemId: null, opcoes: { velocidade: 90 }, semente: 7 }), T0);
const sAna = emJogo("dddddddd-dddd-4ddd-8ddd-000000000001", ana);
const sBeto = emJogo("dddddddd-dddd-4ddd-8ddd-000000000002", beto);
const sCaio = emJogo("dddddddd-dddd-4ddd-8ddd-000000000003", caio);

/** Ana, Beto e Caio em jogo; a da frente é a Ana (com o relógio correndo). */
function grupoDeTres() {
  let g = criarGrupo();
  for (const s of [sAna, sBeto, sCaio]) g = adicionarAba(g, s, T0);
  return ativarAba(g, sAna.id, T0);
}

function adaptadores() {
  return [
    ["Supabase falso", () => { const nuvem = fakeSupabaseKids(); const remoto = remotoKidsSupabase(nuvem.supabase); return { remoto, repo: criarRepositorioKids(remoto), sessoes: () => [...nuvem.state.tabelas.kids_sessoes.values()], partida: (id) => nuvem.state.tabelas.kids_partidas_salvas.get(id) ?? null }; }],
    ["local (vazio)", () => { const storage = memoryStorage(); const remoto = remotoKidsLocal(storage); return { remoto, repo: criarRepositorioKids(remoto), sessoes: () => JSON.parse(storage.getItem("terra-kids-sessoes-v1") || "[]"), partida: (id) => JSON.parse(storage.getItem("terra-kids-partidas-v1") || "[]").find((p) => p.crianca_id === id) ?? null }; }],
  ];
}

// ---- regras puras do grupo
test("escolherAbas: só as dos ids, na ordem do grupo; id desconhecido é ignorado", () => {
  const g = grupoDeTres();
  assert.deepEqual(escolherAbas(g, [sCaio.id, "nao-existe", sAna.id]).map((s) => s.praticante.nome), ["Ana", "Caio"]);
  assert.deepEqual(escolherAbas(g, []), []);
});

test("tirarAbas: tira só as escolhidas; a da frente passa para uma que ficou e o relógio dela volta a correr", () => {
  const g = pausarTudo(grupoDeTres(), T0 + 5000);
  const depois = tirarAbas(g, [sAna.id], T0 + 6000);
  assert.deepEqual(depois.abas.map((s) => s.praticante.nome), ["Beto", "Caio"]);
  assert.ok([sBeto.id, sCaio.id].includes(depois.ativa), "a aba da frente é uma que ficou");
  assert.equal(depois.abas.find((s) => s.id === depois.ativa).ativoDesde, T0 + 6000, "o relógio da que ficou na frente volta a correr");
  // tirar uma que NÃO está na frente não muda a da frente
  const g2 = ativarAba(g, sBeto.id, T0 + 6000);
  assert.equal(tirarAbas(g2, [sCaio.id], T0 + 7000).ativa, sBeto.id);
});

test("tirarAbas: ninguém sobrando (ou só conclusão já salva) = grupo vazio", () => {
  const g = grupoDeTres();
  assert.deepEqual(tirarAbas(g, [sAna.id, sBeto.id, sCaio.id], T0), criarGrupo());
  const salva = { ...sCaio, fase: "fim", salva: true };
  let g2 = adicionarAba(adicionarAba(criarGrupo(), sAna, T0), salva, T0);
  assert.deepEqual(abasQuePodemSair(g2).map((s) => s.id), [sAna.id], "a concluída e salva não aparece em Quem sai?");
  g2 = tirarAbas(g2, [sAna.id], T0);
  assert.equal(ninguemSobrou(g2), true);
  assert.deepEqual(g2, criarGrupo());
  // e o tirarAba antigo continua igual
  assert.deepEqual(tirarAba(grupoDeTres(), sBeto.id, T0).abas.map((s) => s.praticante.nome), ["Ana", "Caio"]);
});

// ---- efeito no banco, nos dois adaptadores
for (const [nome, montar] of adaptadores()) {
  test(`${nome}: encerrar só a Ana -> uma linha abandonada só dela, a partida salva dela descartada; o Beto intacto`, async () => {
    const { repo, sessoes, partida } = montar();
    await repo.salvarPartida(sAna, T0 + 1000);
    await repo.salvarPartida(sBeto, T0 + 1000);
    let g = grupoDeTres();
    const saidas = [];
    const r = await encerrarAbas({ sessoes: escolherAbas(g, [sAna.id]), repo, agora: T0 + 60_000, aoSair: (id) => { saidas.push(id); g = tirarAbas(g, [id], T0 + 60_000); } });
    assert.deepEqual(r, { saiu: [sAna.id], falhas: [] });
    assert.deepEqual(saidas, [sAna.id]);
    assert.deepEqual(sessoes().map((l) => [l.praticante_id, l.resultado]), [[ana.id, "abandonada"]]);
    assert.equal(partida(ana.id).estado, null, "a partida salva da Ana foi descartada");
    assert.ok(partida(beto.id).estado, "a do Beto continua");
    assert.deepEqual(g.abas.map((s) => s.praticante.nome), ["Beto", "Caio"]);
    assert.equal(g.abas.find((s) => s.praticante.id === beto.id).fase, "jogo", "o Beto continua jogando");
  });

  test(`${nome}: continuar mais tarde só o Beto -> a partida dele salva, nenhuma linha de sessão; a Ana fica`, async () => {
    const { repo, sessoes, partida } = montar();
    const r = await continuarAbas({ sessoes: [sBeto], todas: false, repo, agora: T0 + 60_000 });
    assert.deepEqual(r, { saiu: [sBeto.id], falhas: [] });
    assert.equal(sessoes().length, 0);
    assert.equal(partida(beto.id).estado.sessao.id, sBeto.id);
    assert.equal(partida(ana.id), null, "nada da Ana");
  });

  test(`${nome}: encerrar todas -> as três abandonadas e grupo vazio (igual a antes)`, async () => {
    const { repo, sessoes } = montar();
    let g = grupoDeTres();
    const r = await encerrarAbas({ sessoes: abasQuePodemSair(g), repo, agora: T0 + 60_000, aoSair: (id) => { g = tirarAbas(g, [id], T0 + 60_000); } });
    assert.equal(r.saiu.length, 3);
    assert.equal(sessoes().filter((l) => l.resultado === "abandonada").length, 3);
    assert.equal(ninguemSobrou(g), true);
    assert.deepEqual(g, criarGrupo());
  });

  test(`${nome}: a gravação da Ana falha -> ela fica no grupo com o erro; o Beto (marcado) sai e o Caio segue`, async () => {
    const { remoto, repo, sessoes } = montar();
    const inserir = remoto.inserirSessao;
    remoto.inserirSessao = (linha) => (linha.praticante_id === ana.id ? Promise.reject(Object.assign(new Error("Failed to fetch"), { tipo: "rede" })) : inserir(linha));
    let g = grupoDeTres();
    const r = await encerrarAbas({ sessoes: escolherAbas(g, [sAna.id, sBeto.id]), repo, agora: T0 + 60_000, aoSair: (id) => { g = tirarAbas(g, [id], T0 + 60_000); } });
    assert.deepEqual(r.saiu, [sBeto.id]);
    assert.deepEqual(r.falhas.map((f) => f.sessao.id), [sAna.id]);
    assert.match(erroDasFalhas(r.falhas).message, /a partida de Ana não foi gravada \(Failed to fetch\)/);
    assert.deepEqual(g.abas.map((s) => s.praticante.nome), ["Ana", "Caio"], "a Ana continua (dá para tentar de novo) e o Caio segue");
    assert.deepEqual(sessoes().map((l) => l.praticante_id), [beto.id]);
    // "Tentar de novo" com a rede de volta: só a Ana
    remoto.inserirSessao = inserir;
    const r2 = await encerrarAbas({ sessoes: escolherAbas(g, [sAna.id]), repo, agora: T0 + 90_000, aoSair: (id) => { g = tirarAbas(g, [id], T0 + 90_000); } });
    assert.deepEqual(r2, { saiu: [sAna.id], falhas: [] });
    assert.deepEqual(g.abas.map((s) => s.praticante.nome), ["Caio"]);
  });

  test(`${nome}: falha só na Ana, marcada sozinha -> o Beto e o Caio não saem`, async () => {
    const { remoto, repo, sessoes } = montar();
    remoto.inserirSessao = () => Promise.reject(Object.assign(new Error("Failed to fetch"), { tipo: "rede" }));
    let g = grupoDeTres();
    const r = await encerrarAbas({ sessoes: escolherAbas(g, [sAna.id]), repo, agora: T0 + 60_000, aoSair: (id) => { g = tirarAbas(g, [id], T0 + 60_000); } });
    assert.deepEqual(r.saiu, []);
    assert.equal(g.abas.length, 3);
    assert.equal(sessoes().length, 0);
  });
}

test("sem o 006: continuar mais tarde só de parte das crianças é recusado; de todas, o jogo fica neste navegador", async () => {
  const nuvem = fakeSupabaseKids({ com006: false });
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  await assert.rejects(continuarAbas({ sessoes: [sBeto], todas: false, repo, agora: T0 }), /só vale para todas as crianças juntas/);
  assert.deepEqual(await continuarAbas({ sessoes: [sAna, sBeto], todas: true, repo, agora: T0 }), { saiu: [], falhas: [], semPartidaSalva: true });
});

test("a conferência do banco falha -> encerrar lança e ninguém sai", async () => {
  const nuvem = fakeSupabaseKids();
  nuvem.state.offline = true;
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  const saidas = [];
  await assert.rejects(encerrarAbas({ sessoes: [sAna], repo, agora: T0, aoSair: (id) => saidas.push(id) }));
  assert.deepEqual(saidas, []);
});
