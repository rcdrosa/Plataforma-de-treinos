// Planeta Terrinha, treino em BLOCOS: ensaio de ponta a ponta pelo repositório, com o Supabase FALSO
// (tests/helpers/fake-cloud.mjs, o banco de hoje: 006 e 007, SEM o 008) e com o modo local (appStorage). Só dados de
// demonstração. Na mesma "nuvem":
//   1. um treino ANTIGO gravado pela tela de antes ({ tipo, exercicio, repeticoes }) e um treino PLANO (antes dos
//      blocos) continuam sendo lidos e jogados até o fim (o histórico grava; o dado é o número de itens de antes);
//   2. uma partida salva ANTIGA (itens planos, o JSON exato de hoje) volta, continua e fecha;
//   3. um treino NOVO em blocos é salvo (só blocos), lido, jogado (dado = número de blocos) e gravado no histórico;
//   4. excluir de vez um exercício aposentado DENTRO de um bloco de treino ativo é recusado (o app confere; o banco
//      sem o 008 não conferiria); com o treino excluído, sai.
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSupabaseKids, memoryStorage } from "./helpers/fake-cloud.mjs";
import { CHAVES_LOCAIS, criarRepositorioKids, remotoKidsLocal, remotoKidsSupabase } from "../src/funcionalidades/kids/repositorio-kids.mjs";
import { sessaoParaJson, concluirSessao, confirmarDado, criarSessao, entrarParada, reservarExercicio, terminarParada } from "../src/funcionalidades/kids/sessao.mjs";
import { textoDoBloco } from "../src/funcionalidades/kids/itens-treino.mjs";

const T0 = Date.UTC(2026, 11, 24, 15, 0, 0);
const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ANA = ID(1), BETO = ID(2), CAIO = ID(3);
const AGACHA = ID(11), FLEXAO = ID(12), PRANCHA = ID(13);
const T_ANTIGO = ID(21), T_PLANO = ID(22), T_BLOCOS = ID(23);

/** Visita todas as paradas (na ordem do sorteio) e fala com o Professor. */
function jogarAteOFim(s0, desde) {
  let s = s0;
  let t = desde;
  for (const p of s.missao.paradas.filter((x) => !s.estados[x.id])) {
    t += 60_000;
    s = terminarParada(reservarExercicio(entrarParada(s, p.id)), p.tipo === "figurinha" ? "achada" : p.tipo === "bau" ? "aberto" : "derrotado", t);
  }
  return concluirSessao(s, t + 60_000);
}

const adaptadores = [
  ["Supabase falso (006 e 007, sem o 008)", () => {
    const nuvem = fakeSupabaseKids();
    return { repo: criarRepositorioKids(remotoKidsSupabase(nuvem.supabase)), gravarCru: (t) => nuvem.state.tabelas.kids_treinos.set(t.id, t), partidaCrua: (l) => nuvem.state.tabelas.kids_partidas_salvas.set(l.crianca_id, l), treinoCru: (id) => nuvem.state.tabelas.kids_treinos.get(id) };
  }],
  ["local (appStorage)", () => {
    const storage = memoryStorage();
    const ler = (k) => JSON.parse(storage.getItem(CHAVES_LOCAIS[k]) || "[]");
    return { repo: criarRepositorioKids(remotoKidsLocal(storage)),
      gravarCru: (t) => storage.setItem(CHAVES_LOCAIS.treinos, JSON.stringify([...ler("treinos"), t])),
      partidaCrua: (l) => storage.setItem(CHAVES_LOCAIS.partidas, JSON.stringify([...ler("partidas"), l])),
      treinoCru: (id) => ler("treinos").find((t) => t.id === id) };
  }],
];

for (const [nome, criar] of adaptadores) {
  test(`${nome}: treino antigo, treino plano, partida salva antiga e treino em blocos, de ponta a ponta`, async () => {
    const { repo, gravarCru, partidaCrua, treinoCru } = criar();
    for (const [id, n] of [[ANA, "Ana"], [BETO, "Beto"], [CAIO, "Caio"]]) await repo.criarPraticante({ id, nome: n, personagem: "unicornio" });
    await repo.criarExercicio({ id: AGACHA, nome: "Agachamento", medida: "repeticoes" });
    await repo.criarExercicio({ id: FLEXAO, nome: "Flexão", medida: "repeticoes" });
    await repo.criarExercicio({ id: PRANCHA, nome: "Prancha", medida: "segundos" });
    // gravados ANTES dos blocos, direto no armazenamento (como estão no banco real hoje)
    gravarCru({ id: T_ANTIGO, nome: "Treino antigo", nevoa: 15, arquivado: false, itens: [{ tipo: "Força", exercicio: "Agachamento", repeticoes: 8 }, { tipo: "Agilidade", exercicio: "Polichinelo", repeticoes: 15 }] });
    const planos = [{ exercicio_id: AGACHA, nome: "Agachamento", medida: "repeticoes", quantidade: 10 }, { exercicio_id: PRANCHA, nome: "Prancha", medida: "segundos", quantidade: 20 }, { exercicio_id: FLEXAO, nome: "Flexão", medida: "repeticoes", quantidade: 6 }];
    gravarCru({ id: T_PLANO, nome: "Treino plano", nevoa: 15, arquivado: false, itens: planos });
    // treino NOVO em blocos, pelo repositório (como a tela salva)
    await repo.salvarTreino({ id: T_BLOCOS, nome: "Treino em blocos", nevoa: 15, arquivado: false, itens: [
      { tipo: "bloco", series: 3, modo: "voltas", exercicios: [planos[0], planos[2]] },
      { tipo: "bloco", series: 2, modo: "sequencia", exercicios: [planos[1]] },
    ] });
    assert.equal(treinoCru(T_BLOCOS).itens.every((i) => i.tipo === "bloco"), true, "gravado só em blocos");
    assert.equal(treinoCru(T_PLANO).itens[0].tipo, undefined, "o plano continua como estava (ninguém regrava)");

    const treinos = Object.fromEntries((await repo.listarTreinos()).map((t) => [t.nome, t]));
    assert.deepEqual(treinos["Treino antigo"].itens.map((b) => [b.series, b.exercicios[0].nome, b.exercicios[0].exercicio_id]), [[1, "Agachamento", AGACHA], [1, "Polichinelo", null]]);
    assert.equal(treinos["Treino plano"].itens.length, 3);
    assert.equal(treinos["Treino em blocos"].itens.length, 2);

    // 1. o antigo e o plano jogam até o fim (dado = número de itens de antes)
    for (const [crianca, t, dado] of [[ANA, "Treino antigo", 2], [BETO, "Treino plano", 3]]) {
      const s0 = confirmarDado(criarSessao({ id: ID(100 + dado), praticante: { id: crianca, nome: "x", personagem: "unicornio" }, treino: treinos[t], semente: 7 }), T0);
      assert.equal(s0.missao.dado, dado);
      const fim = jogarAteOFim(s0, T0);
      assert.deepEqual(await repo.salvarSessao(fim), { ok: true });
    }

    // 2. partida salva ANTIGA do Caio (o JSON exato de hoje: itens planos), no meio do Treino plano
    let meio = confirmarDado(criarSessao({ id: ID(200), praticante: { id: CAIO, nome: "Caio", personagem: "unicornio" }, treino: { id: T_PLANO, nome: "Treino plano", nevoa: 15, itens: planos }, semente: 11 }), T0);
    const p1 = meio.missao.paradas.find((p) => p.tipo !== "figurinha");
    meio = terminarParada(reservarExercicio(entrarParada(meio, p1.id)), p1.tipo === "bau" ? "aberto" : "derrotado", T0 + 60_000);
    const estadoDeHoje = JSON.parse(JSON.stringify({ versao: 1, sessao: { ...sessaoParaJson(meio), treino: { id: T_PLANO, nome: "Treino plano", nevoa: 15, itens: planos }, ativoDesde: null } }));
    partidaCrua({ crianca_id: CAIO, estado: estadoDeHoje, fila_item_id: null, versao: 1, atualizado_em: "2026-12-24T15:01:00.000Z" });
    const lida = await repo.lerPartida(CAIO);
    assert.ok(lida, "a partida salva antiga voltou");
    assert.equal(lida.sessao.treino.itens.length, 3);
    assert.equal(lida.sessao.proximoExercicio, 1);
    const fimCaio = jogarAteOFim(lida.sessao, T0 + 120_000);
    assert.equal(fimCaio.fase, "fim");
    assert.deepEqual(await repo.salvarSessao(fimCaio), { ok: true });

    // 3. o treino em blocos: dado 2; a 1ª parada visitada recebe o 1º bloco inteiro
    let s = confirmarDado(criarSessao({ id: ID(300), praticante: { id: ANA, nome: "Ana", personagem: "unicornio" }, treino: treinos["Treino em blocos"], semente: 3 }), T0);
    assert.equal(s.missao.dado, 2);
    const primeira = s.missao.paradas.filter((p) => p.tipo !== "figurinha").at(-1);
    s = reservarExercicio(entrarParada(s, primeira.id));
    assert.equal(textoDoBloco(s.treino.itens[s.encontro.exercicio]), "3 voltas. Em cada volta, nesta ordem: 10 repetições de Agachamento e 6 repetições de Flexão");
    s = jogarAteOFim(terminarParada(s, primeira.tipo === "bau" ? "aberto" : "derrotado", T0 + 60_000), T0 + 60_000);
    assert.deepEqual(await repo.salvarSessao(s), { ok: true });
    const historico = await repo.listarSessoes(ANA);
    assert.equal(historico.length, 2, "Ana: o antigo e o em blocos");
    assert.equal((await repo.resumoDe(ANA)).sessoes, 2);

    // 4. a Flexão, aposentada, está DENTRO do 1º bloco do treino ativo: excluir de vez é recusado
    await repo.arquivarTreino(T_PLANO); // a Flexão também está no plano: tira ele do caminho
    await repo.aposentarExercicio(FLEXAO);
    assert.deepEqual(await repo.treinosQueUsam(FLEXAO), ["Treino em blocos"]);
    await assert.rejects(repo.excluirExercicio(FLEXAO), (e) => e.tipo === "em-uso" && /Treino em blocos/.test(e.message));
    assert.ok((await repo.listarExercicios()).some((e) => e.id === FLEXAO), "a Flexão ficou");
    await repo.arquivarTreino(T_BLOCOS);
    await repo.excluirExercicio(FLEXAO);
    assert.equal((await repo.listarExercicios()).some((e) => e.id === FLEXAO), false, "com o treino excluído, sai");
    // o histórico e o treino arquivado guardam o nome
    assert.equal(treinoCru(T_BLOCOS).itens[0].exercicios[1].nome, "Flexão");
  });
}
