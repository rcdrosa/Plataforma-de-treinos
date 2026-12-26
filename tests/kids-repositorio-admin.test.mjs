// Planeta Terrinha: o repositório da administração (exercícios, treinos, filas, sessões, partidas salvas). Os MESMOS
// casos rodam nos dois adaptadores: Supabase (com o Supabase falso, tests/helpers/fake-cloud.mjs) e local (appStorage).
// E o estado "falta o 006" (D5): o site no ar antes do banco novo não quebra.
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSupabaseKids, memoryStorage } from "./helpers/fake-cloud.mjs";
import { CHAVES_LOCAIS, criarRepositorioKids, faltaO006, remotoKidsLocal, remotoKidsSupabase } from "../src/funcionalidades/kids/repositorio-kids.mjs";
import { itensLidos, textoQuantidade } from "../src/funcionalidades/kids/itens-treino.mjs";
import { proximoItem } from "../src/funcionalidades/kids/fila.mjs";
import { concluirSessao, confirmarDado, criarSessao, entrarParada, reservarExercicio, terminarParada } from "../src/funcionalidades/kids/sessao.mjs";

const T0 = Date.UTC(2026, 11, 22, 9, 0, 0);
const uuid = (n) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
const joao = { id: uuid(1), nome: "João", personagem: "unicornio" };
const bloco1 = (i) => ({ tipo: "bloco", series: 1, modo: "voltas", exercicios: [i] });
const maria = { id: uuid(2), nome: "Maria", personagem: "unicornio-azul" };

function adaptadores() {
  return [
    ["Supabase falso", () => { const nuvem = fakeSupabaseKids(); return { nuvem, repo: criarRepositorioKids(remotoKidsSupabase(nuvem.supabase)), novoRepo: () => criarRepositorioKids(remotoKidsSupabase(nuvem.supabase)) }; }],
    ["local (appStorage)", () => { const storage = memoryStorage(); return { storage, repo: criarRepositorioKids(remotoKidsLocal(storage)), novoRepo: () => criarRepositorioKids(remotoKidsLocal(storage)) }; }],
  ];
}

function jogar(sessaoBase, concluir = true) {
  let s = confirmarDado(sessaoBase, T0);
  for (const [i, p] of s.missao.paradas.entries()) {
    s = entrarParada(s, p.id);
    if (p.tipo !== "figurinha") s = reservarExercicio(s);
    s = terminarParada(s, p.tipo === "bau" ? "aberto" : p.tipo === "monstro" ? "derrotado" : "achada", T0 + (i + 1) * 60_000);
  }
  return concluir ? concluirSessao(s, T0 + 20 * 60_000) : s;
}

for (const [nome, criar] of adaptadores()) {
  test(`${nome}: o 006 está lá (local: sempre)`, async () => {
    const { repo } = criar();
    assert.equal(await repo.estado006(), true);
  });

  test(`${nome}: exercícios Kids: criar, listar, nome repetido recusado (maiúscula e espaço), medida só repetições ou segundos, aposentar`, async () => {
    const { repo } = criar();
    await repo.criarExercicio({ id: uuid(11), nome: "Agachamento", medida: "repeticoes" });
    await repo.criarExercicio({ id: uuid(12), nome: "  Prancha ", medida: "segundos" });
    await assert.rejects(repo.criarExercicio({ id: uuid(13), nome: "  agachamento  ", medida: "repeticoes" }), (e) => e.tipo === "repetido" && /já existe/i.test(e.message));
    await assert.rejects(repo.criarExercicio({ id: uuid(14), nome: "AGACHAMENTO", medida: "segundos" }), (e) => e.tipo === "repetido");
    await assert.rejects(repo.criarExercicio({ id: uuid(15), nome: "Corrida", medida: "metros" }), /repetições ou segundos/);
    await assert.rejects(repo.criarExercicio({ id: uuid(16), nome: "   ", medida: "segundos" }), /nome/i);
    await assert.rejects(repo.criarExercicio({ id: uuid(17), nome: "x".repeat(41), medida: "segundos" }), /40/);
    let lista = await repo.listarExercicios();
    assert.deepEqual(lista.map((e) => [e.nome, e.medida, e.aposentado]), [["Agachamento", "repeticoes", false], ["Prancha", "segundos", false]]);
    await repo.aposentarExercicio(uuid(12));
    lista = await repo.listarExercicios();
    assert.deepEqual(lista.map((e) => [e.nome, e.aposentado]), [["Agachamento", false], ["Prancha", true]], "aposentado continua na lista (os treinos antigos usam)");
  });

  test(`${nome}: treinos: formato novo ao salvar; o antigo é lido convertido; editar troca; arquivar recusa se está em fila pendente e diz em qual criança`, async () => {
    const { repo } = criar();
    await repo.criarExercicio({ id: uuid(11), nome: "Agachamento", medida: "repeticoes" });
    await repo.criarExercicio({ id: uuid(12), nome: "Prancha", medida: "segundos" });
    const t1 = { id: uuid(21), nome: "Treino 1", nevoa: 15, itens: [{ exercicio_id: uuid(11), nome: "Agachamento", medida: "repeticoes", quantidade: 10 }, { exercicio_id: uuid(12), nome: "Prancha", medida: "segundos", quantidade: 30 }] };
    const antigo = { id: uuid(22), nome: "Treino velho", nevoa: 20, itens: [{ tipo: "Força", exercicio: "Agachamento", repeticoes: 8 }, { tipo: "Agilidade", exercicio: "Pular corda", repeticoes: 20 }] };
    await repo.salvarTreino(t1);
    await repo.salvarTreino(antigo);
    let lista = await repo.listarTreinos();
    assert.deepEqual(lista.map((t) => [t.nome, t.arquivado]), [["Treino 1", false], ["Treino velho", false]]);
    assert.deepEqual(lista[1].itens, [
      { exercicio_id: uuid(11), nome: "Agachamento", medida: "repeticoes", quantidade: 8 },
      { exercicio_id: null, nome: "Pular corda", medida: "repeticoes", quantidade: 20 },
    ].map(bloco1), "o item antigo acha o exercício pelo nome; sem achar, fica null (cada um vira bloco de 1)");
    await repo.salvarTreino({ ...t1, nome: "Treino 1 (novo)" });
    await repo.criarPraticante(joao); await repo.criarPraticante(maria);
    await repo.gravarFila({ crianca_id: joao.id, itens: [{ id: uuid(31), treino_id: t1.id }], versao: null });
    await assert.rejects(repo.arquivarTreino(t1.id), (e) => e.tipo === "em-fila" && /está na fila de João/.test(e.message));
    await repo.arquivarTreino(antigo.id);
    lista = await repo.listarTreinos();
    assert.deepEqual(lista.map((t) => [t.nome, t.arquivado]), [["Treino 1 (novo)", false], ["Treino velho", true]], "arquivar marca, não apaga");
  });

  test(`${nome}: filas: criar (versão 1), gravar com a versão certa sobe; a gravação velha é recusada ("a fila mudou em outro aparelho")`, async () => {
    const { repo, novoRepo } = criar();
    await repo.criarPraticante(joao);
    const v1 = await repo.gravarFila({ crianca_id: joao.id, itens: [{ id: uuid(31), treino_id: uuid(21) }], versao: null });
    assert.equal(v1.versao, 1);
    const outroAparelho = novoRepo();
    const v2 = await outroAparelho.gravarFila({ crianca_id: joao.id, itens: [{ id: uuid(31), treino_id: uuid(21) }, { id: uuid(32), treino_id: uuid(22) }], versao: 1 });
    assert.equal(v2.versao, 2);
    await assert.rejects(repo.gravarFila({ crianca_id: joao.id, itens: [], versao: 1 }), (e) => e.tipo === "conflito" && /mudou em outro aparelho/.test(e.message));
    await assert.rejects(repo.gravarFila({ crianca_id: joao.id, itens: [], versao: null }), (e) => e.tipo === "conflito", "criar de novo uma fila que já existe");
    const filas = await repo.listarFilas();
    assert.deepEqual(filas.map((f) => [f.crianca_id, f.versao, f.itens.length]), [[joao.id, 2, 2]], "a gravação velha não apagou nada");
  });

  test(`${nome}: ponta a ponta da fila: concluir anda, abandonar não anda; cada criança na sua fila`, async () => {
    const { repo, novoRepo } = criar();
    await repo.criarPraticante(joao); await repo.criarPraticante(maria);
    const treino = { id: uuid(21), nome: "Treino 1", nevoa: 15, itens: [{ exercicio_id: null, nome: "Agachamento", medida: "repeticoes", quantidade: 10 }, { exercicio_id: null, nome: "Prancha", medida: "segundos", quantidade: 20 }] };
    await repo.salvarTreino(treino);
    await repo.gravarFila({ crianca_id: joao.id, itens: [{ id: uuid(31), treino_id: treino.id }, { id: uuid(32), treino_id: treino.id }], versao: null });
    await repo.gravarFila({ crianca_id: maria.id, itens: [{ id: uuid(41), treino_id: treino.id }], versao: null });
    const proximoDe = async (c) => proximoItem((await repo.listarFilas()).find((f) => f.crianca_id === c.id), await repo.listarSessoes())?.id ?? null;
    assert.equal(await proximoDe(joao), uuid(31));
    // abandona (Encerrar) e recarrega (outro repositório): o mesmo item volta
    const s1 = { ...criarSessao({ id: uuid(51), praticante: joao, treino, semente: 3 }), filaItemId: uuid(31) };
    await repo.abandonarSessao(jogar(s1, false), T0 + 5 * 60_000);
    assert.equal(await proximoDe(joao), uuid(31), "abandono não anda");
    const s2 = { ...criarSessao({ id: uuid(52), praticante: joao, treino, semente: 4 }), filaItemId: uuid(31) };
    await novoRepo().salvarSessao(jogar(s2));
    assert.equal(await proximoDe(joao), uuid(32), "concluir anda");
    assert.equal(await proximoDe(maria), uuid(41), "a Maria não anda com a sessão do João");
    const historico = await repo.listarSessoes(joao.id);
    assert.deepEqual(historico.map((l) => [l.id, l.resultado, l.fila_item_id]).sort(), [[uuid(51), "abandonada", uuid(31)], [uuid(52), "concluida", uuid(31)]]);
  });

  test(`${nome}: partida salva cuja sessão já tem linha (abandonada ou concluída, aqui ou em outro aparelho) não volta`, async () => {
    const { repo, novoRepo } = criar();
    await repo.criarPraticante(joao);
    await repo.criarPraticante(maria);
    const treino = { id: uuid(21), nome: "Treino 1", nevoa: 15, itens: [{ exercicio_id: null, nome: "Agachamento", medida: "repeticoes", quantidade: 10 }] };
    const s = { ...confirmarDado(criarSessao({ id: uuid(51), praticante: joao, treino, semente: 3 }), T0), filaItemId: uuid(31) };
    await repo.salvarPartida(s, T0 + 60_000);
    // o abandono foi gravado, mas o "descartar" não chegou (a rede caiu entre os dois)
    await novoRepo().abandonarSessao(s, T0 + 90_000);
    assert.equal((await repo.lerPartida(joao.id))?.sessao.id ?? null, null, "a sessão abandonada não volta como partida salva");
    // a da Maria (sem linha) continua
    const m = { ...confirmarDado(criarSessao({ id: uuid(52), praticante: maria, treino, semente: 4 }), T0), filaItemId: uuid(41) };
    await repo.salvarPartida(m, T0 + 60_000);
    assert.equal((await repo.lerPartida(maria.id)).sessao.id, uuid(52));
    await novoRepo().salvarSessao(jogar(m));
    assert.equal((await repo.lerPartida(maria.id))?.sessao.id ?? null, null, "nem a concluída");
  });

  test(`${nome}: partida salva: uma por criança; gravar troca; ler volta igual; descartar = vazia (sem apagar a linha)`, async () => {
    const { repo, nuvem, storage } = criar();
    await repo.criarPraticante(joao);
    const treino = { id: uuid(21), nome: "Treino 1", nevoa: 15, itens: [{ exercicio_id: null, nome: "Agachamento", medida: "repeticoes", quantidade: 10 }] };
    assert.equal(await repo.lerPartida(joao.id), null);
    const s = { ...confirmarDado(criarSessao({ id: uuid(51), praticante: joao, treino, semente: 3 }), T0), filaItemId: uuid(31) };
    await repo.salvarPartida(s, T0 + 60_000);
    const s2 = { ...s, mapa: { ...s.mapa, x: 500 } };
    await repo.salvarPartida(s2, T0 + 120_000);
    const lida = await repo.lerPartida(joao.id);
    assert.equal(lida.sessao.id, s.id);
    assert.equal(lida.sessao.mapa.x, 500, "a última gravação vale");
    assert.equal(lida.filaItemId, uuid(31));
    assert.equal(lida.sessao.tempoAtivoMs, 120_000);
    await repo.descartarPartida(joao.id);
    assert.equal(await repo.lerPartida(joao.id), null);
    if (nuvem) {
      assert.equal(nuvem.state.tabelas.kids_partidas_salvas.size, 1, "a linha continua, com estado vazio");
      assert.equal(nuvem.state.tabelas.kids_partidas_salvas.get(joao.id).estado, null);
      assert.ok(!nuvem.state.chamadas.some((c) => c.startsWith("delete")), "ninguém apaga");
    } else {
      assert.ok(storage.getItem(CHAVES_LOCAIS.partidas));
    }
  });
}

test("falta o 006 (site no ar antes do banco novo): detecta, as partes novas avisam, e o resto funciona como hoje", async () => {
  const nuvem = fakeSupabaseKids({ com006: false });
  const repo = criarRepositorioKids(remotoKidsSupabase(nuvem.supabase));
  assert.equal(await repo.estado006(), false);
  for (const fazer of [() => repo.listarExercicios(), () => repo.listarFilas(), () => repo.lerPartida(joao.id), () => repo.criarExercicio({ id: uuid(11), nome: "Agachamento", medida: "repeticoes" }), () => repo.gravarFila({ crianca_id: joao.id, itens: [], versao: null })]) {
    await assert.rejects(fazer(), (e) => e.tipo === "falta006" && /006/.test(e.message));
  }
  // o resto: criar criança, treino antigo, jogar e gravar a sessão concluída (sem resultado e sem fila_item_id)
  await repo.criarPraticante(joao);
  const antigo = { id: uuid(22), nome: "Treino velho", nevoa: 20, itens: [{ tipo: "Força", exercicio: "Agachamento", repeticoes: 8 }] };
  nuvem.state.tabelas.kids_treinos.set(antigo.id, antigo); // gravado antes, pela tela antiga
  const treinos = await repo.listarTreinos();
  assert.deepEqual(treinos.map((t) => [t.nome, t.arquivado, t.itens[0].exercicios[0].quantidade]), [["Treino velho", false, 8]]);
  const s = jogar(criarSessao({ id: uuid(51), praticante: joao, treino: treinos[0], semente: 3 }));
  assert.deepEqual(await repo.salvarSessao(s), { ok: true });
  const linha = nuvem.state.tabelas.kids_sessoes.get(s.id);
  assert.ok(linha && !("resultado" in linha) && !("fila_item_id" in linha), "grava sem as colunas novas");
  // abandono sem o 006 NÃO grava: quando a coluna nascer, a linha viraria 'concluida' (o padrão) e andaria a fila
  const meio = jogar(criarSessao({ id: uuid(52), praticante: joao, treino: treinos[0], semente: 4 }), false);
  assert.deepEqual(await repo.abandonarSessao(meio, T0 + 60_000), { ok: true, nadaAGravar: true });
  assert.equal(nuvem.state.tabelas.kids_sessoes.size, 1);
  // gravar treino novo sem o 006: sem a coluna arquivado
  await repo.salvarTreino({ id: uuid(23), nome: "Treino 2", nevoa: 15, itens: [{ exercicio_id: null, nome: "Prancha", medida: "segundos", quantidade: 20 }] });
  assert.ok(!("arquivado" in nuvem.state.tabelas.kids_treinos.get(uuid(23))));
  assert.equal((await repo.listarSessoes(joao.id)).length, 1, "o histórico lê sem as colunas novas");
});

test("006 aplicado pela metade (kids_filas já existe, as colunas novas de kids_sessoes ainda não): a sessão concluída grava sem elas", async () => {
  const nuvem = fakeSupabaseKids({ com006: false });
  const remoto = remotoKidsSupabase(nuvem.supabase);
  remoto.tem006 = async () => true; // a checagem olha kids_filas, que o passo 7 já criou
  const repo = criarRepositorioKids(remoto);
  await repo.criarPraticante(joao);
  const treino = { id: uuid(22), nome: "Treino velho", nevoa: 20, itens: [{ exercicio_id: null, nome: "Agachamento", medida: "repeticoes", quantidade: 8 }] };
  const s = { ...jogar(criarSessao({ id: uuid(53), praticante: joao, treino, semente: 3 })), filaItemId: uuid(31) };
  assert.deepEqual(await repo.salvarSessao(s), { ok: true }, "a conclusão não se perde nem prende a criança na tela");
  const linha = nuvem.state.tabelas.kids_sessoes.get(uuid(53));
  assert.ok(linha, "a linha foi gravada");
  assert.equal("resultado" in linha, false);
});

test("trava de gravação por sessão E resultado: gravada como abandonada não bloqueia a concluída; mesma sessão com o mesmo resultado continua gravando uma vez só", async () => {
  const gravadas = [];
  // sem o 009 (M-20261225-02): a posição dos baús não entra nesta conta
  const remoto = { tem006: async () => true, tem007: async () => true, tem009: async () => false, inserirSessao: async (linha) => { gravadas.push(`${linha.id}:${linha.resultado}`); } };
  const repo = criarRepositorioKids(remoto);
  const treino = { id: uuid(24), nome: "Treino", nevoa: 15, itens: [{ exercicio_id: null, nome: "Agachamento", medida: "repeticoes", quantidade: 8 }] };
  const base = criarSessao({ id: uuid(60), praticante: joao, treino, semente: 5 });
  const pelaMetade = jogar(base, false);
  assert.equal((await repo.abandonarSessao(pelaMetade, T0 + 5 * 60_000)).ok, true);
  assert.equal((await repo.abandonarSessao(pelaMetade, T0 + 5 * 60_000)).jaSalva, true, "o mesmo abandono de novo: não grava outra vez");
  const concluida = jogar(base, true);
  assert.deepEqual(await repo.salvarSessao(concluida), { ok: true }, "a conclusão depois do abandono grava (antes: jaSalva, e não gravava)");
  assert.deepEqual(await repo.salvarSessao(concluida), { ok: true, jaSalva: true }, "a mesma conclusão de novo: idempotente");
  assert.deepEqual(gravadas, [`${uuid(60)}:abandonada`, `${uuid(60)}:concluida`]);
});

test("faltaO006: tabela ou coluna que falta (42P01, 42703, PGRST204, PGRST205) e mensagens desses casos; o resto não", () => {
  for (const e of [{ code: "42P01" }, { code: "42703" }, { code: "PGRST204" }, { code: "PGRST205" }, { message: "Could not find the table 'public.kids_filas' in the schema cache" }, { message: "column kids_sessoes.resultado does not exist" }, { message: "relation \"public.kids_filas\" does not exist" }]) {
    assert.equal(faltaO006(e), true, JSON.stringify(e));
  }
  for (const e of [{ code: "23505" }, { code: "42501" }, { message: "TypeError: Failed to fetch" }, { message: "JWT expired", code: "PGRST301" }, null]) assert.equal(faltaO006(e), false, JSON.stringify(e));
});

test("texto da quantidade (tela do exercício): repetições ou segundos, com o singular", () => {
  assert.equal(textoQuantidade({ nome: "Agachamento", medida: "repeticoes", quantidade: 10 }), "10 repetições de Agachamento");
  assert.equal(textoQuantidade({ nome: "Prancha", medida: "segundos", quantidade: 30 }), "30 segundos de Prancha");
  assert.equal(textoQuantidade({ nome: "Salto", medida: "repeticoes", quantidade: 1 }), "1 repetição de Salto");
  assert.equal(textoQuantidade({ nome: "Prancha", medida: "segundos", quantidade: 1 }), "1 segundo de Prancha");
  assert.deepEqual(itensLidos([{ tipo: "Força", exercicio: "Remada", repeticoes: 5 }, { exercicio_id: "e1", nome: "Prancha", medida: "segundos", quantidade: 30 }, null, { lixo: true }], [{ id: "e9", nome: "remada " }]), [
    { exercicio_id: "e9", nome: "Remada", medida: "repeticoes", quantidade: 5 },
    { exercicio_id: "e1", nome: "Prancha", medida: "segundos", quantidade: 30 },
  ].map(bloco1), "item estragado sai fora; o nome acha sem diferenciar maiúscula e espaço");
});
