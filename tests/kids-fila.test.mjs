// Planeta Terrinha: a fila de treinos de cada criança (D2). A fila NÃO guarda "concluído": um item está concluído se e
// somente se existe uma sessão com fila_item_id = id do item e resultado = 'concluida'. Próximo treino = o primeiro
// item não concluído. Regras puras (fila.mjs), as mesmas na administração e no jogo. Nada aqui abre navegador.
import assert from "node:assert/strict";
import test from "node:test";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { avisos, concluidos, estadoDaFila, filasComTreinoPendente, moverItem, pendentes, porNaFila, proximoItem, tirarItem } from "../src/funcionalidades/kids/fila.mjs";

const joao = { id: "c-joao", nome: "João" };
const maria = { id: "c-maria", nome: "Maria" };
const lia = { id: "c-lia", nome: "Lia" };
const item = (id, treino_id) => ({ id, treino_id });
const fila = (crianca, itens, versao = 1) => ({ crianca_id: crianca.id, itens, versao });
const sessao = (crianca, fila_item_id, resultado, id = `s-${fila_item_id}-${resultado}-${Math.random()}`) => ({ id, praticante_id: crianca.id, fila_item_id, resultado });

test("concluir anda: o próximo é o primeiro item sem sessão concluída", () => {
  const f = fila(joao, [item("a", "T1"), item("b", "T2"), item("c", "T4")]);
  assert.equal(proximoItem(f, []).id, "a");
  const s = [sessao(joao, "a", "concluida")];
  assert.equal(proximoItem(f, s).id, "b");
  assert.equal(pendentes(f, s), 2);
  assert.deepEqual([...concluidos(s)], ["a"]);
});

test("abandonar não anda: o mesmo item volta", () => {
  const f = fila(joao, [item("a", "T1"), item("b", "T2")]);
  const s = [sessao(joao, "a", "abandonada")];
  assert.equal(proximoItem(f, s).id, "a");
  assert.equal(pendentes(f, s), 2);
  assert.equal(concluidos(s).size, 0);
});

test("abandonar duas vezes e concluir anda UMA vez só", () => {
  const f = fila(joao, [item("a", "T1"), item("b", "T2"), item("c", "T3")]);
  const s = [sessao(joao, "a", "abandonada"), sessao(joao, "a", "abandonada"), sessao(joao, "a", "concluida")];
  assert.equal(proximoItem(f, s).id, "b");
  assert.equal(pendentes(f, s), 2);
});

test("a mesma sessão gravada (ou lida) duas vezes não anda duas vezes", () => {
  const f = fila(joao, [item("a", "T1"), item("b", "T2"), item("c", "T3")]);
  const linha = sessao(joao, "a", "concluida", "s-1");
  const s = [linha, { ...linha }];
  assert.equal(proximoItem(f, s).id, "b");
  assert.equal(pendentes(f, s), 2);
});

test("sessão sem item de fila (antiga, ou sem o 006) e resultado desconhecido não concluem nada", () => {
  const f = fila(joao, [item("a", "T1")]);
  const s = [{ id: "x", praticante_id: joao.id, resultado: "concluida" }, { id: "y", praticante_id: joao.id, fila_item_id: "a" }, sessao(joao, "a", "outra")];
  assert.equal(proximoItem(f, s).id, "a");
});

test("duas crianças com filas diferentes e o MESMO treino: cada uma anda só com a sua sessão", () => {
  const fj = fila(joao, [item("j1", "T1"), item("j2", "T2")]);
  const fm = fila(maria, [item("m1", "T1"), item("m2", "T5")]);
  const s = [sessao(joao, "j1", "concluida")];
  assert.equal(proximoItem(fj, s).id, "j2");
  assert.equal(proximoItem(fm, s).id, "m1", "o T1 da Maria continua pendente");
  assert.equal(proximoItem(fm, s).treino_id, "T1");
});

test("o Ricardo reordena e tira pendentes no meio; os concluídos ficam fixos no topo", () => {
  const f = fila(joao, [item("a", "T1"), item("b", "T2"), item("c", "T3"), item("d", "T4")]);
  const s = [sessao(joao, "a", "concluida")];
  const subiu = moverItem(f, s, "c", -1);
  assert.equal(subiu.ok, true);
  assert.deepEqual(subiu.itens.map((i) => i.id), ["a", "c", "b", "d"]);
  assert.equal(proximoItem({ ...f, itens: subiu.itens }, s).id, "c");
  const desceu = moverItem({ ...f, itens: subiu.itens }, s, "c", 1);
  assert.deepEqual(desceu.itens.map((i) => i.id), ["a", "b", "c", "d"]);
  const tirou = tirarItem(f, s, "c");
  assert.equal(tirou.ok, true);
  assert.deepEqual(tirou.itens.map((i) => i.id), ["a", "b", "d"]);
  assert.equal(proximoItem({ ...f, itens: tirou.itens }, s).id, "b");
  const ultimo = moverItem(f, s, "d", 1);
  assert.equal(ultimo.ok, false, "o último não desce");
});

test("mexer num concluído é recusado: nem subir, nem descer, nem tirar, nem passar um pendente por cima dele", () => {
  const f = fila(joao, [item("a", "T1"), item("b", "T2"), item("c", "T3")]);
  const s = [sessao(joao, "a", "concluida")];
  for (const r of [moverItem(f, s, "a", 1), moverItem(f, s, "a", -1), tirarItem(f, s, "a"), moverItem(f, s, "b", -1)]) {
    assert.equal(r.ok, false);
    assert.match(r.motivo, /concluído|primeiro/);
  }
  assert.equal(moverItem(f, s, "zzz", 1).ok, false, "item que não está na fila");
});

test("estado da fila: feito riscado em cima, o da vez destacado, o resto na fila (mesmo se um concluído ficou depois de um pendente)", () => {
  const f = fila(joao, [item("b", "T2"), item("a", "T1"), item("c", "T3")]);
  const s = [sessao(joao, "a", "concluida")];
  assert.deepEqual(estadoDaFila(f, s).map((i) => [i.id, i.estado]), [["a", "feito"], ["b", "vez"], ["c", "pendente"]]);
  const movido = moverItem(f, s, "c", -1);
  assert.deepEqual(movido.itens.map((i) => i.id), ["a", "c", "b"], "ao gravar, os concluídos vão para o topo");
});

test("pôr na fila: no fim, com id novo; o mesmo treino pode entrar duas vezes", () => {
  const f = fila(joao, [item("a", "T1")]);
  const r = porNaFila(f, "T1", "n1");
  assert.deepEqual(r.itens, [item("a", "T1"), item("n1", "T1")]);
  assert.deepEqual(porNaFila(null, "T2", "n2").itens, [item("n2", "T2")]);
});

test("fila vazia (ou sem fila): sem próximo, 0 pendentes", () => {
  assert.equal(proximoItem(fila(joao, []), []), null);
  assert.equal(proximoItem(null, []), null);
  assert.equal(proximoItem(undefined, undefined), null);
  assert.equal(pendentes(null, []), 0);
  const tudoFeito = fila(joao, [item("a", "T1")]);
  assert.equal(proximoItem(tudoFeito, [sessao(joao, "a", "concluida")]), null);
});

test("avisos: 0 = está sem treino (vermelho, primeiro); 1 = apenas mais 1 treino; 2 = apenas mais 2 treinos; 3 ou mais = nada", () => {
  const filas = [
    fila(joao, [item("j1", "T1"), item("j2", "T2")]),
    fila(maria, [item("m1", "T1"), item("m2", "T2"), item("m3", "T3"), item("m4", "T4")]),
    fila(lia, [item("l1", "T1"), item("l2", "T2")]),
  ];
  const pedro = { id: "c-pedro", nome: "Pedro" };
  const s = [sessao(lia, "l1", "concluida"), sessao(maria, "m1", "abandonada")];
  const a = avisos([joao, maria, lia, pedro], filas, s);
  assert.deepEqual(a.map((x) => [x.crianca_id, x.nivel, x.texto]), [
    ["c-pedro", "vermelho", "Pedro está sem treino"],
    ["c-lia", "ambar", "Lia tem apenas mais 1 treino"],
    ["c-joao", "ambar", "João tem apenas mais 2 treinos"],
  ]);
  const tudoFeito = avisos([lia], [fila(lia, [item("l1", "T1")])], [sessao(lia, "l1", "concluida")]);
  assert.deepEqual(tudoFeito.map((x) => x.texto), ["Lia está sem treino"]);
});

test("treino em fila pendente: diz em qual criança está (para recusar arquivar); concluído não conta", () => {
  const filas = [fila(joao, [item("j1", "T1"), item("j2", "T2")]), fila(maria, [item("m1", "T1")]), fila(lia, [item("l1", "T3")])];
  const s = [sessao(maria, "m1", "concluida")];
  assert.deepEqual(filasComTreinoPendente("T1", filas, s, [joao, maria, lia]), ["João"]);
  assert.deepEqual(filasComTreinoPendente("T9", filas, s, [joao, maria, lia]), []);
  assert.deepEqual(filasComTreinoPendente("T3", filas, s, [joao, maria, lia]), ["Lia"]);
});

test("as regras da fila não tocam no navegador (localStorage, window, document, fetch)", async () => {
  const armadilha = armarNavegador();
  try {
    const f = fila(joao, [item("a", "T1"), item("b", "T2")]);
    proximoItem(f, []); estadoDaFila(f, []); moverItem(f, [], "b", -1); tirarItem(f, [], "a"); avisos([joao], [f], []);
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
});
