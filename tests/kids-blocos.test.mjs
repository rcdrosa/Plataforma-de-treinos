// Planeta Terrinha: treino em BLOCOS de séries (relato de 23/12/2026 02:26). Regras puras; nada aqui abre navegador.
//   - formato novo do item: { tipo: "bloco", series, modo: "voltas" | "sequencia", exercicios: [{ exercicio_id, nome, medida, quantidade }] };
//   - leitura compatível (itensLidos): bloco como está; item plano de hoje e item antigo { tipo, exercicio, repeticoes }
//     viram bloco de 1 exercício e 1 série; modo ausente ou inválido = voltas;
//   - o dado, as paradas e a missão contam BLOCOS; a k-ésima parada de exercício recebe o k-ésimo bloco inteiro;
//   - a partida salva e a sessão de hoje (itens planos) continuam abrindo e fechando;
//   - limites (1 a 10 séries, 1 a 8 exercícios por bloco, 1 a 20 blocos) recusados no salvar, com frase em português;
//   - textoDoBloco (a prévia do editor, nas palavras da criança: voltas e vezes) nos dois modos, com singular e plural.
import assert from "node:assert/strict";
import test from "node:test";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { erroDosBlocos, itensLidos, passoDoBloco, textoDoBloco, totalDeExercicios, treinoUsaExercicio } from "../src/funcionalidades/kids/itens-treino.mjs";
import { criarMissao, dividirMissao } from "../src/funcionalidades/kids/missao.mjs";
import { partidaDoJson } from "../src/funcionalidades/kids/partida-salva.mjs";
import { registroDaSessao } from "../src/funcionalidades/kids/registro-sessao.mjs";
import { concluirSessao, confirmarDado, criarSessao, entrarParada, reservarExercicio, resumoConclusao, sessaoParaJson, terminarParada } from "../src/funcionalidades/kids/sessao.mjs";

const T0 = Date.UTC(2026, 11, 24, 9, 0, 0);
const A = { exercicio_id: "e1", nome: "Agachamento", medida: "repeticoes", quantidade: 10 };
const F = { exercicio_id: "e2", nome: "Flexão", medida: "repeticoes", quantidade: 12 };
const P = { exercicio_id: "e3", nome: "Prancha", medida: "segundos", quantidade: 30 };
const bloco = (series, exercicios, modo) => ({ tipo: "bloco", series, ...(modo ? { modo } : {}), exercicios });
const lia = { id: "c-lia", nome: "Lia", personagem: "unicornio" };

test("leitura: bloco como está; item plano e item antigo viram bloco de 1 exercício e 1 série", () => {
  const lidos = itensLidos([
    bloco(3, [A, F], "sequencia"),
    { ...P },
    { tipo: "Força", exercicio: "  Remada ", repeticoes: 8 },
    null, { lixo: true },
  ], [{ id: "e9", nome: "remada" }]);
  assert.deepEqual(lidos, [
    { tipo: "bloco", series: 3, modo: "sequencia", exercicios: [A, F] },
    { tipo: "bloco", series: 1, modo: "voltas", exercicios: [P] },
    { tipo: "bloco", series: 1, modo: "voltas", exercicios: [{ exercicio_id: "e9", nome: "Remada", medida: "repeticoes", quantidade: 8 }] },
  ]);
  assert.deepEqual(itensLidos(lidos), lidos, "ler de novo o que já foi lido não muda nada");
});

test("leitura: modo ausente ou inválido lê como voltas; séries fora de 1 a 10 ficam dentro; bloco sem exercício legível sai", () => {
  const lidos = itensLidos([bloco(2, [A]), bloco(2, [A, F], "zigue"), bloco(0, [A]), bloco(99, [A]), bloco(2, [null, { lixo: 1 }])]);
  assert.deepEqual(lidos.map((b) => [b.modo, b.series, b.exercicios.length]), [["voltas", 2, 1], ["voltas", 2, 2], ["voltas", 1, 1], ["voltas", 10, 1]]);
});

test("salvar recusa: bloco sem exercício, séries fora de 1 a 10, mais de 8 exercícios no bloco, 0 ou mais de 20 blocos", () => {
  assert.equal(erroDosBlocos([bloco(3, [A, F]), P]), null, "bloco e item plano juntos: aceito");
  assert.match(erroDosBlocos([bloco(3, [A]), bloco(2, [])]), /O bloco 2 não tem exercício/);
  assert.match(erroDosBlocos([bloco(0, [A])]), /O bloco 1 precisa de 1 a 10 séries/);
  assert.match(erroDosBlocos([bloco(11, [A])]), /O bloco 1 precisa de 1 a 10 séries/);
  assert.match(erroDosBlocos([bloco(2.5, [A])]), /O bloco 1 precisa de 1 a 10 séries/);
  assert.match(erroDosBlocos([bloco(2, Array.from({ length: 9 }, () => A))]), /O bloco 1 tem 9 exercícios: o máximo é 8/);
  assert.match(erroDosBlocos([]), /O treino precisa de pelo menos 1 bloco/);
  assert.match(erroDosBlocos(Array.from({ length: 21 }, () => bloco(1, [A]))), /O treino tem no máximo 20 blocos/);
  assert.match(erroDosBlocos([bloco(2, [A, { nome: "", medida: "repeticoes", quantidade: 0 }])]), /O bloco 1 tem um exercício que não dá para ler/);
});

test("treino de 3 blocos (5 exercícios): o dado é 3, a divisão é de 3 e há 3 paradas de exercício", () => {
  const treino = { id: "t1", nome: "Blocos", nevoa: 15, itens: [bloco(3, [A, F]), bloco(2, [P]), bloco(1, [A, F], "sequencia")] };
  assert.equal(totalDeExercicios(treino.itens), 5);
  const m = criarMissao(treino, 1234);
  assert.equal(m.dado, 3, "o dado cai no número de BLOCOS");
  assert.deepEqual({ baus: m.baus, monstros: m.monstros, figurinha: m.figurinha }, dividirMissao(3));
  assert.equal(m.paradas.filter((p) => p.tipo !== "figurinha").length, 3);
  assert.equal(m.paradas.filter((p) => p.tipo === "figurinha").length, 1);
});

test("a k-ésima parada de exercício recebe o k-ésimo bloco INTEIRO, na ordem do professor; a porcentagem conta blocos", () => {
  const blocos = [bloco(3, [A, F]), bloco(2, [P]), bloco(4, [F, A, P], "sequencia")];
  let s = confirmarDado(criarSessao({ id: "s1", praticante: lia, treino: { id: "t1", nome: "Blocos", nevoa: 15, itens: blocos }, semente: 99 }), T0);
  const comExercicio = s.missao.paradas.filter((p) => p.tipo !== "figurinha");
  // a criança visita na ordem dos lugares sorteados, não na ordem do professor: mesmo assim o bloco vai na ordem
  const visitas = [...comExercicio].reverse();
  const recebidos = [];
  for (const [k, p] of visitas.entries()) {
    s = entrarParada(s, p.id);
    s = reservarExercicio(s);
    recebidos.push(s.treino.itens[s.encontro.exercicio]);
    s = terminarParada(s, p.tipo === "bau" ? "aberto" : "derrotado", T0 + (k + 1) * 60_000);
    if (k === 0) assert.equal(resumoConclusao(s).porcentagemTreino, 33, "1 de 3 blocos");
  }
  assert.deepEqual(recebidos, blocos.map((b) => ({ ...b, modo: b.modo ?? "voltas" })));
  const fig = s.missao.paradas.find((p) => p.tipo === "figurinha");
  s = terminarParada(entrarParada(s, fig.id), "achada", T0 + 10 * 60_000);
  s = concluirSessao(s, T0 + 11 * 60_000);
  assert.equal(resumoConclusao(s).porcentagemTreino, 100);
  const linha = registroDaSessao(s);
  assert.equal(linha.missao.dado, 3);
  assert.equal(linha.missao.treino.itens.length, 3, "o histórico guarda os 3 blocos");
});

test("partida salva de HOJE (itens planos, gravada antes dos blocos) abre, continua e fecha", () => {
  // o JSON exatamente como a versão de hoje grava: itens planos no treino; encontro/estados/eventos com "exercicio"
  const planos = [A, P, F];
  let hoje = confirmarDado(criarSessao({ id: "s-velha", praticante: lia, treino: { id: "t1", nome: "Treino de hoje", nevoa: 15, itens: planos }, semente: 5 }), T0);
  const [p1, p2] = hoje.missao.paradas.filter((p) => p.tipo !== "figurinha");
  hoje = terminarParada(reservarExercicio(entrarParada(hoje, p1.id)), p1.tipo === "bau" ? "aberto" : "derrotado", T0 + 60_000);
  const json = JSON.parse(JSON.stringify({ versao: 1, sessao: { ...sessaoParaJson(hoje), treino: { id: "t1", nome: "Treino de hoje", nevoa: 15, itens: planos }, ativoDesde: null } }));
  assert.equal(json.sessao.treino.itens[0].tipo, undefined, "a fixture tem o formato de hoje (sem bloco)");
  let s = partidaDoJson(json);
  assert.ok(s, "a partida antiga abriu");
  assert.deepEqual(s.treino.itens, planos.map((i) => ({ tipo: "bloco", series: 1, modo: "voltas", exercicios: [i] })));
  assert.equal(s.proximoExercicio, 1);
  s = reservarExercicio(entrarParada(s, p2.id));
  assert.deepEqual(s.treino.itens[s.encontro.exercicio].exercicios, [P], "a 2ª parada recebe o 2º item de antes");
  assert.equal(textoDoBloco(s.treino.itens[s.encontro.exercicio]), "30 segundos de Prancha", "para quem joga, o texto de sempre");
  s = terminarParada(s, p2.tipo === "bau" ? "aberto" : "derrotado", T0 + 120_000);
  for (const p of s.missao.paradas.filter((x) => !s.estados[x.id])) s = terminarParada(reservarExercicio(entrarParada(s, p.id)), p.tipo === "figurinha" ? "achada" : p.tipo === "bau" ? "aberto" : "derrotado", T0 + 180_000);
  s = concluirSessao(s, T0 + 240_000);
  assert.equal(s.fase, "fim");
  assert.equal(registroDaSessao(s).missao.dado, 3, "fecha com o mesmo dado");
});

test("textoDoBloco: voltas e sequência, com singular e plural", () => {
  assert.equal(textoDoBloco(bloco(1, [A])), "10 repetições de Agachamento", "1 exercício e 1 série: o texto de sempre");
  assert.equal(textoDoBloco(bloco(3, [A])), "3 voltas de 10 repetições de Agachamento");
  assert.equal(textoDoBloco(bloco(3, [A], "sequencia")), "3 voltas de 10 repetições de Agachamento", "1 exercício: o modo não muda nada");
  assert.equal(textoDoBloco(bloco(3, [A, F])), "3 voltas. Em cada volta, nesta ordem: 10 repetições de Agachamento e 12 repetições de Flexão");
  assert.equal(textoDoBloco(bloco(2, [A, F, P])), "2 voltas. Em cada volta, nesta ordem: 10 repetições de Agachamento, 12 repetições de Flexão e 30 segundos de Prancha");
  assert.equal(textoDoBloco(bloco(3, [A, F], "sequencia")), "Um exercício por vez: 10 repetições de Agachamento, 3 vezes; depois 12 repetições de Flexão, 3 vezes");
  assert.equal(textoDoBloco(bloco(1, [A, F])), "1 série: 10 repetições de Agachamento e 12 repetições de Flexão");
  assert.equal(textoDoBloco(bloco(1, [A, F], "sequencia")), "1 série: 10 repetições de Agachamento e 12 repetições de Flexão", "com 1 série os dois modos são iguais");
  assert.equal(textoDoBloco(bloco(2, [{ ...A, quantidade: 1 }, { ...P, quantidade: 1 }], "sequencia")), "Um exercício por vez: 1 repetição de Agachamento, 2 vezes; depois 1 segundo de Prancha, 2 vezes");
  assert.equal(textoDoBloco(bloco(1, [{ ...A, quantidade: 1 }])), "1 repetição de Agachamento");
});

test("passoDoBloco no 1º passo (a tela da criança): título, aviso do modo e as linhas na ordem", () => {
  const primeiro = (item) => { const p = passoDoBloco(item, 0); return { titulo: p.titulo, aviso: p.aviso, linhas: p.linhas }; };
  assert.deepEqual(primeiro(bloco(1, [A])), { titulo: null, aviso: null, linhas: ["10 repetições de Agachamento"] });
  assert.deepEqual(primeiro(bloco(3, [A, F])), { titulo: "Volta 1 de 3", aviso: "Faça os exercícios nesta ordem", linhas: ["10 repetições de Agachamento", "12 repetições de Flexão"] });
  assert.deepEqual(primeiro(bloco(3, [A, F], "sequencia")), { titulo: "Agachamento: vez 1 de 3", aviso: null, linhas: ["10 repetições de Agachamento", "12 repetições de Flexão"] });
  assert.deepEqual(primeiro(bloco(1, [A, F], "sequencia")), { titulo: "Bloco: 1 volta", aviso: "Faça os exercícios nesta ordem", linhas: ["10 repetições de Agachamento", "12 repetições de Flexão"] });
});

test("treinoUsaExercicio olha o item plano, o antigo e DENTRO dos blocos", () => {
  const ex = { id: "e7", nome: "Polichinelo" };
  assert.equal(treinoUsaExercicio([bloco(2, [A, { exercicio_id: "e7", nome: "Polichinelo", medida: "repeticoes", quantidade: 5 }])], ex), true, "pelo id dentro do bloco");
  assert.equal(treinoUsaExercicio([bloco(2, [A, { exercicio_id: null, nome: " polichinelo ", medida: "repeticoes", quantidade: 5 }])], ex), true, "pelo nome dentro do bloco");
  assert.equal(treinoUsaExercicio([{ exercicio_id: "e7", nome: "X", medida: "repeticoes", quantidade: 5 }], ex), true, "item plano pelo id");
  assert.equal(treinoUsaExercicio([{ tipo: "Agilidade", exercicio: "Polichinelo", repeticoes: 20 }], ex), true, "item antigo pelo nome");
  assert.equal(treinoUsaExercicio([bloco(2, [A, F]), P], ex), false);
  assert.equal(treinoUsaExercicio(null, ex), false);
});

test("as regras dos blocos não tocam no navegador", () => {
  const armadilha = armarNavegador();
  try {
    itensLidos([bloco(2, [A, F]), P]); erroDosBlocos([bloco(2, [A])]); textoDoBloco(bloco(2, [A, F], "sequencia"));
    criarMissao({ itens: [bloco(2, [A, F])] }, 1);
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
});
