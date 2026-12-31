// Planeta Terrinha: arquivar criança e "excluir de vez" (criança arquivada; exercício aposentado), relatos de
// 23/12/2026 02:23 e 02:29. Pelo repositório, com os DOIS adaptadores: o Supabase falso (tests/helpers/fake-cloud.mjs,
// com as recusas do supabase/migrations/007_kids_arquivar_excluir.sql) e o local com o armazenamento vazio. E o banco
// SEM o 007: o novo recusa com "falta007" e o resto funciona.
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSupabaseKids, memoryStorage } from "./helpers/fake-cloud.mjs";
import { CHAVES_LOCAIS, criarRepositorioKids, MENSAGEM_FALTA_007, remotoKidsLocal, remotoKidsSupabase } from "../src/funcionalidades/kids/repositorio-kids.mjs";

const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ANA = ID(1), BETO = ID(2);
const AGACHA = ID(11), PULO = ID(12);
const T_ATIVO = ID(21), T_VELHO = ID(22), T_BLOCOS = ID(23);

const ADAPTADORES = [
  ["Supabase falso", () => {
    const nuvem = fakeSupabaseKids();
    const remoto = remotoKidsSupabase(nuvem.supabase);
    const t = nuvem.state.tabelas;
    return { nuvem, remoto, repo: criarRepositorioKids(remoto), linhas: { sessoes: () => [...t.kids_sessoes.values()], filas: () => [...t.kids_filas.values()], partidas: () => [...t.kids_partidas_salvas.values()], criancas: () => [...t.kids_praticantes.values()], exercicios: () => [...t.kids_exercicios.values()] } };
  }],
  ["local (vazio)", () => {
    const storage = memoryStorage();
    const remoto = remotoKidsLocal(storage);
    const ler = (k) => () => JSON.parse(storage.getItem(CHAVES_LOCAIS[k]) || "[]");
    return { remoto, repo: criarRepositorioKids(remoto), linhas: { sessoes: ler("sessoes"), filas: ler("filas"), partidas: ler("partidas"), criancas: ler("praticantes"), exercicios: ler("exercicios") } };
  }],
];

const sessao = (n, crianca) => ({ id: ID(100 + n), praticante_id: crianca, treino_id: T_ATIVO, temporada: 1, resultado: "concluida", fila_item_id: null, inicio: "2026-12-20T10:00:00.000Z", fim: "2026-12-20T10:30:00.000Z", tempo_ativo_s: 600, monstros_derrotados: 1, baus_abertos: 2, figurinha: false, missao: {} });

/** Ana e Beto, cada um com 2 sessões, fila e partida salva; 2 exercícios; um treino ativo (Agachamento) e um velho. */
async function semear({ remoto, repo }) {
  await repo.criarPraticante({ id: ANA, nome: "Ana", personagem: "unicornio" });
  await repo.criarPraticante({ id: BETO, nome: "Beto", personagem: "unicornio" });
  for (const [n, c] of [[1, ANA], [2, ANA], [3, BETO], [4, BETO]]) await remoto.inserirSessao(sessao(n, c));
  await repo.gravarFila({ crianca_id: ANA, itens: [{ id: ID(201), treino_id: T_ATIVO }], versao: null });
  await repo.gravarFila({ crianca_id: BETO, itens: [{ id: ID(202), treino_id: T_ATIVO }], versao: null });
  for (const c of [ANA, BETO]) await remoto.gravarPartida({ crianca_id: c, estado: { versao: 1, sessao: { id: ID(300) } }, fila_item_id: null, versao: 1, atualizado_em: "2026-12-23T10:00:00.000Z" });
  await repo.criarExercicio({ id: AGACHA, nome: "Agachamento", medida: "repeticoes" });
  await repo.criarExercicio({ id: PULO, nome: "Pulo", medida: "repeticoes" });
  await repo.salvarTreino({ id: T_ATIVO, nome: "Treino de sábado", nevoa: 15, arquivado: false, itens: [{ exercicio_id: AGACHA, nome: "Agachamento", medida: "repeticoes", quantidade: 10 }] });
  await repo.salvarTreino({ id: T_VELHO, nome: "Treino velho", nevoa: 15, arquivado: false, itens: [{ exercicio_id: PULO, nome: "Pulo", medida: "repeticoes", quantidade: 5 }] });
}
const deAna = (lista, campo = "praticante_id") => lista.filter((l) => l[campo] === ANA).length;

for (const [nome, criar] of ADAPTADORES) {
  test(`${nome}: arquivar e voltar a ativas (a lista diz quem está arquivada; nada é apagado)`, async () => {
    const a = criar();
    await semear(a);
    assert.equal(await a.repo.estado007(), true);
    assert.deepEqual((await a.repo.listarPraticantes()).map((c) => [c.nome, c.arquivado]), [["Ana", false], ["Beto", false]]);
    // Item 5 (D4): com a partida salva, arquivar é recusado; encerrada a partida, arquiva
    await assert.rejects(a.repo.arquivarCrianca(ANA, "Ana"), (e) => e.tipo === "recusado");
    await a.repo.descartarPartida(ANA);
    await a.repo.arquivarCrianca(ANA, "Ana");
    assert.deepEqual((await a.repo.listarPraticantes()).map((c) => [c.nome, c.arquivado]), [["Ana", true], ["Beto", false]]);
    assert.equal(deAna(a.linhas.sessoes()), 2, "histórico fica");
    assert.equal(deAna(a.linhas.filas(), "crianca_id"), 1, "fila fica");
    assert.equal(deAna(a.linhas.partidas(), "crianca_id"), 1, "partida salva fica");
    await a.repo.desarquivarCrianca(ANA);
    assert.deepEqual((await a.repo.listarPraticantes()).map((c) => [c.nome, c.arquivado]), [["Ana", false], ["Beto", false]]);
  });

  test(`${nome}: Item 5 (D4): partida salva da criança (deste ou de outro aparelho) recusa arquivar, com o nome; nada muda`, async () => {
    const a = criar();
    await semear(a);
    await assert.rejects(a.repo.arquivarCrianca(ANA, "Ana"), (e) => e.tipo === "recusado" && e.message === "Há uma partida salva de Ana. Termine ou encerre essa partida antes de arquivar.");
    assert.deepEqual((await a.repo.listarPraticantes()).map((c) => [c.nome, c.arquivado]), [["Ana", false], ["Beto", false]]);
    assert.equal(deAna(a.linhas.partidas(), "crianca_id"), 1, "a partida continua");
  });

  test(`${nome}: Item 5 (D4): sem partida salva, arquiva`, async () => {
    const a = criar();
    await a.repo.criarPraticante({ id: ANA, nome: "Ana", personagem: "unicornio" });
    await a.repo.arquivarCrianca(ANA, "Ana");
    assert.deepEqual((await a.repo.listarPraticantes()).map((c) => [c.nome, c.arquivado]), [["Ana", true]]);
  });

  test(`${nome}: excluir de vez recusa criança NÃO arquivada (nada é apagado)`, async () => {
    const a = criar();
    await semear(a);
    await assert.rejects(a.repo.excluirCrianca(ANA), (e) => e.tipo === "recusado" && /não está arquivada/.test(e.message));
    assert.equal(a.linhas.criancas().length, 2);
    assert.equal(deAna(a.linhas.sessoes()), 2);
    assert.equal(deAna(a.linhas.filas(), "crianca_id"), 1);
    assert.equal(deAna(a.linhas.partidas(), "crianca_id"), 1);
  });

  test(`${nome}: excluir de vez a arquivada apaga as sessões, a fila, a partida e a criança; as do Beto ficam`, async () => {
    const a = criar();
    await semear(a);
    const antes = await a.repo.contagemDe(ANA);
    assert.deepEqual(antes, { sessoes: 2, itensNaFila: 1, partidaSalva: true });
    await a.repo.descartarPartida(ANA); // Item 5 (D4): arquivar pede a partida encerrada (a linha da partida fica)
    await a.repo.arquivarCrianca(ANA, "Ana");
    await a.repo.excluirCrianca(ANA);
    assert.deepEqual(a.linhas.criancas().map((c) => c.nome), ["Beto"]);
    assert.equal(deAna(a.linhas.sessoes()), 0);
    assert.equal(deAna(a.linhas.filas(), "crianca_id"), 0);
    assert.equal(deAna(a.linhas.partidas(), "crianca_id"), 0);
    assert.equal(a.linhas.sessoes().length, 2, "as 2 sessões do Beto ficam");
    assert.equal(a.linhas.filas().length, 1);
    assert.equal(a.linhas.partidas().length, 1);
  });

  test(`${nome}: excluir exercício de vez: só aposentado, nunca o que está em treino não arquivado (diz quais)`, async () => {
    const a = criar();
    await semear(a);
    await assert.rejects(a.repo.excluirExercicio(PULO), (e) => e.tipo === "recusado" && /aposentado/.test(e.message));
    await a.repo.aposentarExercicio(PULO);
    await assert.rejects(a.repo.excluirExercicio(PULO), (e) => e.tipo === "em-uso" && /Treino velho/.test(e.message));
    assert.equal(a.linhas.exercicios().length, 2);
    // o treino velho é excluído (arquivado): agora sai
    await a.repo.arquivarTreino(T_VELHO);
    await a.repo.excluirExercicio(PULO);
    assert.deepEqual(a.linhas.exercicios().map((e) => e.nome), ["Agachamento"]);
    // o treino antigo guarda o nome e a medida
    const velho = (await a.repo.listarTreinos()).find((t) => t.id === T_VELHO);
    assert.deepEqual(velho.itens, [{ tipo: "bloco", series: 1, modo: "voltas", exercicios: [{ exercicio_id: PULO, nome: "Pulo", medida: "repeticoes", quantidade: 5 }] }]);
  });

  // treino em blocos (relato de 23/12/2026 02:26): o exercício fica DENTRO do bloco e continua protegido
  test(`${nome}: excluir exercício de vez: recusado quando ele está dentro de um bloco de treino ativo (2º do bloco)`, async () => {
    const a = criar();
    await semear(a);
    await a.repo.arquivarTreino(T_VELHO);
    await a.repo.salvarTreino({ id: T_BLOCOS, nome: "Treino em blocos", nevoa: 15, arquivado: false, itens: [{ tipo: "bloco", series: 3, modo: "voltas", exercicios: [
      { exercicio_id: AGACHA, nome: "Agachamento", medida: "repeticoes", quantidade: 10 }, { exercicio_id: PULO, nome: "Pulo", medida: "repeticoes", quantidade: 5 }] }] });
    await a.repo.aposentarExercicio(PULO);
    await assert.rejects(a.repo.excluirExercicio(PULO), (e) => e.tipo === "em-uso" && /Treino em blocos/.test(e.message));
    assert.deepEqual(await a.repo.treinosQueUsam(PULO), ["Treino em blocos"]);
    // a recusa também vale direto no adaptador (o que a função do 008 faz no banco; no modo local, o adaptador local)
    if (!a.nuvem) await assert.rejects(a.remoto.excluirExercicio(PULO), (e) => e.tipo === "recusado" && /treino que não foi excluído/.test(e.message));
    assert.equal(a.linhas.exercicios().length, 2, "nada apagado");
    await a.repo.arquivarTreino(T_BLOCOS);
    await a.repo.excluirExercicio(PULO);
    assert.deepEqual(a.linhas.exercicios().map((e) => e.nome), ["Agachamento"], "com o treino excluído, sai");
  });
}

test("sem o 007: estado007 false; arquivar, voltar e excluir recusam com 'falta007'; a lista de crianças funciona", async () => {
  const nuvem = fakeSupabaseKids({ com007: false });
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  await repo.criarPraticante({ id: ANA, nome: "Ana", personagem: "unicornio" });
  assert.equal(await repo.estado007(), false);
  assert.deepEqual((await repo.listarPraticantes()).map((c) => [c.nome, c.arquivado]), [["Ana", false]]);
  for (const fazer of [() => repo.arquivarCrianca(ANA), () => repo.desarquivarCrianca(ANA), () => repo.excluirCrianca(ANA), () => repo.excluirExercicio(AGACHA)]) {
    await assert.rejects(fazer(), (e) => e.tipo === "falta007" && e.message === MENSAGEM_FALTA_007);
  }
  assert.ok(!nuvem.state.chamadas.some((c) => c.startsWith("rpc:")), "nem tenta chamar a função");
});

test("Item 5 (D4): a rede caiu na conferência da partida: arquivar é recusado dizendo que não deu para conferir; nada muda", async () => {
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  await repo.criarPraticante({ id: ANA, nome: "Ana", personagem: "unicornio" });
  assert.equal(await repo.estado007(), true);
  nuvem.state.offline = true;
  await assert.rejects(repo.arquivarCrianca(ANA, "Ana"), (e) => e.tipo === "rede" && /não deu para conferir/i.test(e.message) && /partida salva de Ana/.test(e.message));
  nuvem.state.offline = false;
  assert.deepEqual((await repo.listarPraticantes()).map((c) => [c.nome, c.arquivado]), [["Ana", false]], "não arquivou");
});

test("Item 5 (D4): sem a atualização 006 (não há tabela de partidas) arquivar é recusado dizendo que não deu para conferir", async () => {
  const remoto = { ...remotoKidsLocal(memoryStorage()), tem006: async () => false, tem007: async () => true };
  const repo = criarRepositorioKids(remoto);
  await assert.rejects(repo.arquivarCrianca(ANA, "Ana"), (e) => /não deu para conferir/i.test(e.message));
});

test("a rede caiu: excluir de vez falha com tipo 'rede' e nada é apagado", async () => {
  const nuvem = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  await repo.criarPraticante({ id: ANA, nome: "Ana", personagem: "unicornio" });
  await repo.arquivarCrianca(ANA);
  nuvem.state.offline = true;
  await assert.rejects(repo.excluirCrianca(ANA), (e) => e.tipo === "rede");
  nuvem.state.offline = false;
  assert.equal(nuvem.state.tabelas.kids_praticantes.size, 1);
});
