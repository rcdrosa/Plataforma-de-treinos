// Planeta Terrinha, editor de treinos: a explicação dos dois modos com o exemplo do PRÓPRIO bloco («Circo dos 5
// ajustes», item 4, 25/12/2026). Regra pura: os nomes dos exercícios do bloco, na ordem, com as séries dele:
//   «Em voltas: Agachamento, Flexão, Agachamento, Flexão, Agachamento, Flexão»
//   «Um exercício por vez: Agachamento 3 vezes, depois Flexão 3 vezes»
// Com 1 série os dois jeitos são iguais (iguais: true). Lista com mais de 8 itens termina em «…».
import assert from "node:assert/strict";
import test from "node:test";
import { exemploDosModos } from "../src/funcionalidades/kids/itens-treino.mjs";

const ex = (nome) => ({ exercicio_id: null, nome, medida: "repeticoes", quantidade: 10 });
const bloco = (series, nomes) => ({ tipo: "bloco", series, modo: "voltas", exercicios: nomes.map(ex) });

test("3 séries de Agachamento e Flexão: o texto decidido", () => {
  assert.deepEqual(exemploDosModos(bloco(3, ["Agachamento", "Flexão"])), {
    voltas: "Em voltas: Agachamento, Flexão, Agachamento, Flexão, Agachamento, Flexão",
    sequencia: "Um exercício por vez: Agachamento 3 vezes, depois Flexão 3 vezes",
    iguais: false,
  });
});

test("1 série: os dois jeitos são iguais (e o singular «1 vez»)", () => {
  assert.deepEqual(exemploDosModos(bloco(1, ["Agachamento", "Flexão"])), {
    voltas: "Em voltas: Agachamento, Flexão",
    sequencia: "Um exercício por vez: Agachamento 1 vez, depois Flexão 1 vez",
    iguais: true,
  });
});

test("2 séries com 3 exercícios: os nomes de verdade, na ordem do bloco", () => {
  assert.deepEqual(exemploDosModos(bloco(2, ["Prancha", "Polichinelo", "Agachamento"])), {
    voltas: "Em voltas: Prancha, Polichinelo, Agachamento, Prancha, Polichinelo, Agachamento",
    sequencia: "Um exercício por vez: Prancha 2 vezes, depois Polichinelo 2 vezes, depois Agachamento 2 vezes",
    iguais: false,
  });
});

test("10 séries: a lista das voltas passa de 8 itens e termina em «…»", () => {
  const e = exemploDosModos(bloco(10, ["Agachamento", "Flexão"]));
  assert.equal(e.voltas, "Em voltas: Agachamento, Flexão, Agachamento, Flexão, Agachamento, Flexão, Agachamento, Flexão, …");
  assert.equal(e.sequencia, "Um exercício por vez: Agachamento 10 vezes, depois Flexão 10 vezes");
});

test("8 exercícios: com 1 série cabem os 8 (sem «…»); com 2 séries, as voltas cortam no 8º", () => {
  const nomes = ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"];
  const um = exemploDosModos(bloco(1, nomes));
  assert.equal(um.voltas, "Em voltas: A1, A2, A3, A4, A5, A6, A7, A8");
  assert.equal(um.sequencia, "Um exercício por vez: A1 1 vez, depois A2 1 vez, depois A3 1 vez, depois A4 1 vez, depois A5 1 vez, depois A6 1 vez, depois A7 1 vez, depois A8 1 vez");
  const dois = exemploDosModos(bloco(2, nomes));
  assert.equal(dois.voltas, "Em voltas: A1, A2, A3, A4, A5, A6, A7, A8, …");
  assert.equal(dois.sequencia, "Um exercício por vez: A1 2 vezes, depois A2 2 vezes, depois A3 2 vezes, depois A4 2 vezes, depois A5 2 vezes, depois A6 2 vezes, depois A7 2 vezes, depois A8 2 vezes");
});

test("bloco que não dá para ler: textos vazios", () => {
  assert.deepEqual(exemploDosModos(null), { voltas: "", sequencia: "", iguais: true });
});
