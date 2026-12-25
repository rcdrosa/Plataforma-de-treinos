// Planeta Terrinha: o contador de VOLTAS na tela da criança («Circo dos 5 ajustes», item 1, 25/12/2026). Regras puras.
//   - quantos passos tem um bloco: 1 série = 1; voltas (ou um exercício só) = séries; sequência = séries × exercícios;
//   - o texto e o botão de cada passo («Volta 1 de 3», «Agachamento: vez 1 de 3», «Acabei a volta», «Acabei esta vez»);
//     só o ÚLTIMO passo diz «Acabei o bloco» e conclui; na tela da criança não aparece «séries»;
//   - o passo fica no encontro da parada: partida salva antiga (sem o campo) abre no passo 0; ida e volta da gravação
//     preserva o passo; inválido lê como 0; o passo de uma parada não vaza para a próxima;
//   - o registro da sessão continua 1 por bloco (eventos, porcentagem), nada de evento por volta.
import assert from "node:assert/strict";
import test from "node:test";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { numeroDePassos, passoDoBloco, textoDoBloco } from "../src/funcionalidades/kids/itens-treino.mjs";
import { PARTIDA_VERSAO, partidaDoJson, partidaParaJson } from "../src/funcionalidades/kids/partida-salva.mjs";
import { registroDaSessao } from "../src/funcionalidades/kids/registro-sessao.mjs";
import { atualizarEncontro, avancarPasso, concluirSessao, confirmarDado, criarSessao, entrarParada, passoAtual, reservarExercicio, resumoConclusao, sessaoDoJson, sessaoParaJson, terminarParada } from "../src/funcionalidades/kids/sessao.mjs";

const T0 = Date.UTC(2026, 11, 25, 9, 0, 0);
const A = { exercicio_id: "e1", nome: "Agachamento", medida: "repeticoes", quantidade: 10 };
const F = { exercicio_id: "e2", nome: "Flexão", medida: "repeticoes", quantidade: 12 };
const P = { exercicio_id: "e3", nome: "Prancha", medida: "segundos", quantidade: 30 };
const bloco = (series, exercicios, modo) => ({ tipo: "bloco", series, ...(modo ? { modo } : {}), exercicios });
const lia = { id: "c-lia", nome: "Lia", personagem: "unicornio" };
const passos = (item) => Array.from({ length: numeroDePassos(item) }, (_, i) => passoDoBloco(item, i));

test("número de passos: 1 série = 1; voltas e um exercício só = séries; sequência = séries × exercícios", () => {
  assert.equal(numeroDePassos(bloco(1, [A])), 1);
  assert.equal(numeroDePassos(bloco(1, [A, F])), 1);
  assert.equal(numeroDePassos(bloco(1, [A, F], "sequencia")), 1, "com 1 série os dois modos são 1 passo");
  assert.equal(numeroDePassos(bloco(3, [A])), 3);
  assert.equal(numeroDePassos(bloco(3, [A], "sequencia")), 3, "um exercício só: conta como voltas");
  assert.equal(numeroDePassos(bloco(3, [A, F])), 3);
  assert.equal(numeroDePassos(bloco(3, [A, F], "sequencia")), 6);
  assert.equal(numeroDePassos(bloco(10, [A, F, P], "sequencia")), 30);
  assert.equal(numeroDePassos(null), 0);
});

test("1 série: tudo como antes (um passo só, que conclui)", () => {
  assert.deepEqual(passos(bloco(1, [A])), [{ titulo: null, aviso: null, linhas: ["10 repetições de Agachamento"], destaque: null, botao: "Acabei o exercício", ultimo: true, passo: 0, total: 1 }]);
  assert.deepEqual(passos(bloco(1, [A, F], "sequencia")), [{ titulo: "Bloco: 1 volta", aviso: "Faça os exercícios nesta ordem", linhas: ["10 repetições de Agachamento", "12 repetições de Flexão"], destaque: null, botao: "Acabei o bloco", ultimo: true, passo: 0, total: 1 }]);
});

test("voltas com 2 exercícios e 3 séries: «Volta k de 3», a lista na ordem, «Acabei a volta» e só a 3ª conclui", () => {
  const linhas = ["10 repetições de Agachamento", "12 repetições de Flexão"];
  assert.deepEqual(passos(bloco(3, [A, F])), [
    { titulo: "Volta 1 de 3", aviso: "Faça os exercícios nesta ordem", linhas, destaque: null, botao: "Acabei a volta", ultimo: false, passo: 0, total: 3 },
    { titulo: "Volta 2 de 3", aviso: "Faça os exercícios nesta ordem", linhas, destaque: null, botao: "Acabei a volta", ultimo: false, passo: 1, total: 3 },
    { titulo: "Volta 3 de 3", aviso: "Faça os exercícios nesta ordem", linhas, destaque: null, botao: "Acabei o bloco", ultimo: true, passo: 2, total: 3 },
  ]);
});

test("um exercício só com 3 séries (nos dois modos): «Volta 1 de 3: 10 repetições de Agachamento»", () => {
  for (const modo of ["voltas", "sequencia"]) {
    const ps = passos(bloco(3, [A], modo));
    assert.deepEqual(ps.map((p) => [p.titulo, p.linhas, p.botao, p.ultimo]), [
      [null, ["Volta 1 de 3: 10 repetições de Agachamento"], "Acabei a volta", false],
      [null, ["Volta 2 de 3: 10 repetições de Agachamento"], "Acabei a volta", false],
      [null, ["Volta 3 de 3: 10 repetições de Agachamento"], "Acabei o bloco", true],
    ], modo);
  }
});

test("sequência com 2 exercícios e 3 séries: o passo da vez em destaque, «Acabei esta vez», e só o 6º conclui", () => {
  const ps = passos(bloco(3, [A, F], "sequencia"));
  assert.deepEqual(ps.map((p) => [p.titulo, p.destaque, p.botao, p.ultimo]), [
    ["Agachamento: vez 1 de 3", 0, "Acabei esta vez", false],
    ["Agachamento: vez 2 de 3", 0, "Acabei esta vez", false],
    ["Agachamento: vez 3 de 3", 0, "Acabei esta vez", false],
    ["Flexão: vez 1 de 3", 1, "Acabei esta vez", false],
    ["Flexão: vez 2 de 3", 1, "Acabei esta vez", false],
    ["Flexão: vez 3 de 3", 1, "Acabei o bloco", true],
  ]);
  for (const p of ps) assert.deepEqual(p.linhas, ["10 repetições de Agachamento", "12 repetições de Flexão"], "a lista do bloco inteira");
  assert.equal(ps.filter((p) => p.ultimo).length, 1);
});

test("na tela da criança (2 ou mais séries) não aparece «série»; passo inválido lê como o 1º", () => {
  for (const item of [bloco(3, [A]), bloco(3, [A, F]), bloco(2, [A, F, P], "sequencia"), bloco(10, [P], "sequencia")]) {
    for (const p of passos(item)) assert.doesNotMatch([p.titulo, p.aviso, ...p.linhas, p.botao].join(" | "), /séri/, JSON.stringify(p));
  }
  const item = bloco(3, [A, F]);
  for (const ruim of [undefined, null, -1, 3, 99, 1.5, "1", NaN]) assert.equal(passoDoBloco(item, ruim).passo, 0, String(ruim));
});

test("a prévia do editor («A criança vai ler») usa voltas e vezes, sem «séries»", () => {
  assert.equal(textoDoBloco(bloco(1, [A])), "10 repetições de Agachamento");
  assert.equal(textoDoBloco(bloco(3, [A])), "3 voltas de 10 repetições de Agachamento");
  assert.equal(textoDoBloco(bloco(3, [A, F])), "3 voltas. Em cada volta, nesta ordem: 10 repetições de Agachamento e 12 repetições de Flexão");
  assert.equal(textoDoBloco(bloco(3, [A, F], "sequencia")), "Um exercício por vez: 10 repetições de Agachamento, 3 vezes; depois 12 repetições de Flexão, 3 vezes");
  assert.equal(textoDoBloco(bloco(1, [A, F])), "1 série: 10 repetições de Agachamento e 12 repetições de Flexão", "1 série: como antes");
});

// ---- o passo na sessão e na partida salva

/** Sessão em jogo com o treino [3 séries de A e F em voltas, 2 séries de P]. */
function emJogo(modo) {
  return confirmarDado(criarSessao({ id: "s1", praticante: lia, treino: { id: "t1", nome: "Treino", nevoa: 15, itens: [bloco(3, [A, F], modo), bloco(2, [P])] }, semente: 7 }), T0);
}
const deExercicio = (s) => s.missao.paradas.filter((p) => p.tipo !== "figurinha");
const resultado = (p) => (p.tipo === "bau" ? "aberto" : p.tipo === "monstro" ? "derrotado" : "achada");

test("avançar: passo 0 -> 1 -> 2; no último não passa dele; sem bloco reservado não muda nada", () => {
  let s = emJogo();
  const [p1] = deExercicio(s);
  s = entrarParada(s, p1.id);
  assert.equal(avancarPasso(s), s, "antes de mostrar o bloco (senha do baú) não há passo");
  s = reservarExercicio(s);
  assert.equal(passoAtual(s), 0);
  s = avancarPasso(s); assert.equal(passoAtual(s), 1);
  s = avancarPasso(s); assert.equal(passoAtual(s), 2);
  assert.equal(avancarPasso(s), s, "o último passo não avança: quem conclui é «Acabei o bloco»");
  assert.equal(s.eventos.length, 0, "nenhum evento por volta");
  assert.equal(passoAtual(emJogo()), 0, "sem parada aberta: 0");
});

test("o passo não vaza para a próxima parada", () => {
  let s = emJogo("sequencia");
  const [p1, p2] = deExercicio(s);
  s = reservarExercicio(entrarParada(s, p1.id));
  for (let i = 0; i < 5; i += 1) s = avancarPasso(s);
  assert.equal(passoAtual(s), 5);
  s = terminarParada(s, resultado(p1), T0 + 60_000);
  s = reservarExercicio(entrarParada(s, p2.id));
  assert.equal(passoAtual(s), 0, "a 2ª parada começa no 1º passo");
  assert.equal(passoDoBloco(s.treino.itens[s.encontro.exercicio], passoAtual(s)).linhas[0], "Volta 1 de 2: 30 segundos de Prancha");
});

test("partida salva: ida e volta preserva o passo; a de antes deste lote (sem o campo) e a estragada abrem no passo 0", () => {
  let s = emJogo();
  const [p1] = deExercicio(s);
  s = avancarPasso(reservarExercicio(entrarParada(s, p1.id)));
  const armadilha = armarNavegador();
  let volta;
  try { volta = partidaDoJson(JSON.parse(JSON.stringify(partidaParaJson(s, T0 + 30_000)))); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.equal(volta.encontro.paradaId, p1.id);
  assert.equal(passoAtual(volta), 1, "volta no meio da 2ª volta");
  assert.equal(passoAtual(sessaoDoJson(JSON.parse(JSON.stringify(sessaoParaJson(s))))), 1, "recarregar a página (terra-kids-jogo-v1) também");

  const json = JSON.parse(JSON.stringify(partidaParaJson(s, T0 + 30_000)));
  delete json.sessao.encontro.passo;
  assert.equal(json.versao, PARTIDA_VERSAO, "a versão do formato não mudou");
  const antiga = partidaDoJson(json);
  assert.ok(antiga, "a partida de antes abre");
  assert.equal(passoAtual(antiga), 0);
  for (const ruim of [-2, 3, 2.5, "1", null, { x: 1 }]) assert.equal(passoAtual(atualizarEncontro(s, { passo: ruim })), 0, JSON.stringify(ruim));
  assert.equal(passoAtual(avancarPasso(atualizarEncontro(s, { passo: 99 }))), 1, "do inválido (lido como 0) avança para o 2º");
});

test("o registro continua 1 por bloco: jogar com todas as voltas dá os mesmos eventos e 100%", () => {
  let s = emJogo("sequencia");
  for (const p of s.missao.paradas) {
    s = reservarExercicio(entrarParada(s, p.id));
    // no máximo 60 toques (o maior bloco aqui tem 6 passos): se o último passo nunca chegar, o teste falha em vez de travar
    if (s.encontro.exercicio !== null) for (let i = 0; i < 60 && !passoDoBloco(s.treino.itens[s.encontro.exercicio], passoAtual(s)).ultimo; i += 1) s = avancarPasso(s);
    if (s.encontro.exercicio !== null) assert.equal(passoDoBloco(s.treino.itens[s.encontro.exercicio], passoAtual(s)).ultimo, true, "chegou ao último passo");
    s = terminarParada(s, resultado(p), T0 + 60_000);
  }
  s = concluirSessao(s, T0 + 120_000);
  assert.equal(s.fase, "fim");
  assert.equal(s.eventos.filter((e) => e.exercicio !== undefined).length, 2, "um evento por bloco");
  assert.equal(resumoConclusao(s).porcentagemTreino, 100);
  assert.equal(registroDaSessao(s).missao.dado, 2);
});
