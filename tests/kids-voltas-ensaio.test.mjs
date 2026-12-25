// Planeta Terrinha: ENSAIO de ponta a ponta do contador de voltas («Circo dos 5 ajustes», item 1), com o Supabase
// FALSO (tests/helpers/fake-cloud.mjs) e com o modo local (appStorage em memória). Nada de rede, nada de dado real.
//   - um treino de 2 exercícios e 3 séries (em voltas), salvo pelo repositório como a tela salva;
//   - a criança faz a 1ª volta, começa a 2ª e a partida é guardada («Guardar e continuar depois» = salvarPartida);
//   - a partida volta (lerPartida) no MEIO DA 2ª VOLTA, a criança termina as voltas, o resto das paradas e fala com
//     o Professor; o histórico conta 1 por bloco (2 blocos, 100%), sem evento por volta;
//   - o mesmo com um bloco em sequência (2 exercícios × 3 séries = 6 passos), guardado no 4º passo.
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSupabaseKids, memoryStorage } from "./helpers/fake-cloud.mjs";
import { criarRepositorioKids, remotoKidsLocal, remotoKidsSupabase } from "../src/funcionalidades/kids/repositorio-kids.mjs";
import { passoDoBloco } from "../src/funcionalidades/kids/itens-treino.mjs";
import { avancarPasso, concluirSessao, confirmarDado, criarSessao, entrarParada, passoAtual, reservarExercicio, resumoConclusao, terminarParada } from "../src/funcionalidades/kids/sessao.mjs";

const T0 = Date.UTC(2026, 11, 25, 15, 0, 0);
const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ANA = ID(1), AGACHA = ID(11), FLEXAO = ID(12), PRANCHA = ID(13), TREINO = ID(21);
const A = { exercicio_id: AGACHA, nome: "Agachamento", medida: "repeticoes", quantidade: 10 };
const F = { exercicio_id: FLEXAO, nome: "Flexão", medida: "repeticoes", quantidade: 12 };
const P = { exercicio_id: PRANCHA, nome: "Prancha", medida: "segundos", quantidade: 30 };

const adaptadores = [
  ["Supabase falso", () => criarRepositorioKids(remotoKidsSupabase(fakeSupabaseKids().supabase))],
  ["local (appStorage)", () => criarRepositorioKids(remotoKidsLocal(memoryStorage()))],
];
const resultado = (p) => (p.tipo === "bau" ? "aberto" : p.tipo === "monstro" ? "derrotado" : "achada");
const tela = (s) => passoDoBloco(s.treino.itens[s.encontro.exercicio], passoAtual(s));

for (const [nome, criar] of adaptadores) {
  for (const [modo, guardarNo, textoGuardado] of [["voltas", 1, "Volta 2 de 3"], ["sequencia", 3, "Flexão: vez 1 de 3"]]) {
    test(`${nome}, ${modo}: 2 exercícios × 3 séries jogado até o fim, guardado no meio e retomado no mesmo passo`, async () => {
      const repo = criar();
      await repo.criarPraticante({ id: ANA, nome: "Ana", personagem: "unicornio" });
      for (const [id, n, medida] of [[AGACHA, "Agachamento", "repeticoes"], [FLEXAO, "Flexão", "repeticoes"], [PRANCHA, "Prancha", "segundos"]]) await repo.criarExercicio({ id, nome: n, medida });
      await repo.salvarTreino({ id: TREINO, nome: "Treino de voltas", nevoa: 15, arquivado: false, itens: [
        { tipo: "bloco", series: 3, modo, exercicios: [A, F] },
        { tipo: "bloco", series: 1, modo: "voltas", exercicios: [P] },
      ] });
      const treino = (await repo.listarTreinos()).find((t) => t.id === TREINO);
      let s = confirmarDado(criarSessao({ id: ID(300), praticante: { id: ANA, nome: "Ana", personagem: "unicornio" }, treino, semente: 5 }), T0);
      assert.equal(s.missao.dado, 2);

      // a 1ª parada de exercício: o 1º bloco; avança até o passo de guardar
      const p1 = s.missao.paradas.find((p) => p.tipo !== "figurinha");
      s = reservarExercicio(entrarParada(s, p1.id));
      assert.equal(s.encontro.exercicio, 0);
      for (let i = 0; i < guardarNo; i += 1) s = avancarPasso(s);
      assert.equal(tela(s).titulo, textoGuardado);
      assert.equal(tela(s).ultimo, false);

      // «Guardar e continuar depois» no meio, e a partida volta (pausada) no mesmo passo
      await repo.salvarPartida(s, T0 + 90_000);
      const lida = await repo.lerPartida(ANA);
      assert.ok(lida, "a partida voltou");
      s = lida.sessao;
      assert.equal(s.encontro.paradaId, p1.id, "a parada aberta voltou");
      assert.equal(tela(s).titulo, textoGuardado, "retomou no mesmo passo");
      assert.equal(s.eventos.length, 0, "nenhum evento por volta");

      // termina o bloco: só o último passo diz «Acabei o bloco»
      const botoes = [];
      for (let i = 0; i < 20 && !tela(s).ultimo; i += 1) { botoes.push(tela(s).botao); s = avancarPasso(s); }
      botoes.push(tela(s).botao);
      assert.deepEqual(botoes, modo === "voltas" ? ["Acabei a volta", "Acabei o bloco"] : ["Acabei esta vez", "Acabei esta vez", "Acabei o bloco"]);
      s = terminarParada(s, resultado(p1), T0 + 120_000);

      // o resto das paradas (a 2ª recebe o 2º bloco, no passo 0) e o Professor
      for (const p of s.missao.paradas.filter((x) => !s.estados[x.id])) {
        s = reservarExercicio(entrarParada(s, p.id));
        if (s.encontro.exercicio !== null) { assert.equal(passoAtual(s), 0, "a próxima parada começa no 1º passo"); assert.equal(tela(s).ultimo, true, "1 série: um toque só"); }
        s = terminarParada(s, resultado(p), T0 + 180_000);
      }
      s = concluirSessao(s, T0 + 240_000);
      assert.equal(s.fase, "fim");
      assert.equal(resumoConclusao(s).porcentagemTreino, 100);
      assert.equal(s.eventos.filter((e) => e.exercicio !== undefined).length, 2, "1 evento por bloco");
      assert.deepEqual(await repo.salvarSessao(s), { ok: true });
      await repo.descartarPartida(ANA);
      assert.equal(await repo.lerPartida(ANA), null);
      const [linha] = await repo.listarSessoes(ANA);
      assert.ok(linha, "o histórico tem a sessão");
      assert.equal((await repo.resumoDe(ANA)).sessoes, 1);
    });
  }
}
