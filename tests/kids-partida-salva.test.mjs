// Planeta Terrinha: partida salva ("Continuar mais tarde" e a gravação automática ao fim de cada parada, D6).
// Ida e volta: a sessão guardada volta IGUAL em cena, posição, névoa, paradas feitas, parada aberta, eventos, tempo
// ativo, personagem, treino e item da fila. Regras puras (partida-salva.mjs); nada aqui abre navegador.
import assert from "node:assert/strict";
import test from "node:test";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { PARTIDA_VERSAO, partidaDoJson, partidaParaJson } from "../src/funcionalidades/kids/partida-salva.mjs";
import { confirmarDado, criarSessao, entrarParada, reservarExercicio, terminarParada, tempoAtivoMs } from "../src/funcionalidades/kids/sessao.mjs";
import { revelarEmVolta } from "../src/funcionalidades/kids/nevoa.mjs";

const T0 = Date.UTC(2026, 11, 22, 9, 0, 0);
const treino = { id: "t1", nome: "Treino 1", nevoa: 15, itens: [
  { exercicio_id: "e1", nome: "Agachamento", medida: "repeticoes", quantidade: 10 },
  { exercicio_id: "e2", nome: "Prancha", medida: "segundos", quantidade: 30 },
  { exercicio_id: "e3", nome: "Polichinelo", medida: "repeticoes", quantidade: 15 },
] };
const lia = { id: "c-lia", nome: "Lia", personagem: "unicornio-azul" };

function partidaNoMeio() {
  let s = { ...confirmarDado(criarSessao({ id: "s1", praticante: lia, treino, semente: 77 }), T0), filaItemId: "fila-item-1" };
  const exercicios = s.missao.paradas.filter((p) => p.tipo !== "figurinha");
  s = entrarParada(s, exercicios[0].id); s = reservarExercicio(s);
  s = terminarParada(s, exercicios[0].tipo === "bau" ? "aberto" : "derrotado", T0 + 60_000);
  // segunda parada ABERTA no meio (o monstro já mostrou o exercício)
  s = entrarParada(s, exercicios[1].id); s = reservarExercicio(s);
  s = { ...s, encontro: { ...s.encontro, etapa: "exercicio", chegou: true } };
  // andou: outra cena, outra posição, névoa aberta em dois lugares
  s.mapa = { ...s.mapa, cena: "gelo", x: 400, y: 300, direcao: 3, visitadas: { vila: true, gelo: true } };
  revelarEmVolta(s.mapa.nevoas.vila, 836, 620, 15);
  revelarEmVolta(s.mapa.nevoas.gelo, 400, 300, 15);
  return s;
}

test("ida e volta: mesma cena, posição, névoa, paradas, parada aberta, eventos, personagem, treino e item da fila", () => {
  const s = partidaNoMeio();
  const agora = T0 + 5 * 60_000;
  const texto = JSON.stringify(partidaParaJson(s, agora));
  const volta = partidaDoJson(JSON.parse(texto));
  assert.ok(volta, "a partida voltou");
  assert.equal(volta.id, s.id);
  assert.equal(volta.filaItemId, "fila-item-1");
  assert.deepEqual(volta.praticante, lia);
  // o treino volta como blocos de 1 exercício e 1 série (a sessão guarda a cópia lida), com os mapas lidos (sem o
  // campo = os 4; «mapas por treino», M-20261225-02)
  assert.deepEqual(volta.treino, { ...treino, itens: treino.itens.map((i) => ({ tipo: "bloco", series: 1, modo: "voltas", exercicios: [i] })), biomas: ["gelo", "floresta", "deserto", "pantano"] });
  assert.deepEqual(volta.missao, s.missao);
  assert.equal(volta.fase, "jogo");
  assert.deepEqual(volta.estados, s.estados);
  assert.deepEqual(volta.eventos, s.eventos);
  assert.deepEqual(volta.encontro, s.encontro, "a parada aberta volta aberta, com o mesmo exercício");
  assert.equal(volta.proximoExercicio, s.proximoExercicio);
  assert.deepEqual([volta.mapa.cena, volta.mapa.x, volta.mapa.y, volta.mapa.direcao], ["gelo", 400, 300, 3]);
  assert.deepEqual(volta.mapa.visitadas, { vila: true, gelo: true });
  for (const cena of Object.keys(s.mapa.nevoas)) assert.deepEqual([...volta.mapa.nevoas[cena]], [...s.mapa.nevoas[cena]], `névoa de ${cena}`);
  assert.ok([...volta.mapa.nevoas.gelo].some((v) => v === 255), "o que abriu continua aberto");
  assert.equal(volta.inicio, s.inicio);
});

test("tempo ativo: o trecho que estava correndo entra na partida; ela volta pausada e conta só o tempo jogado", () => {
  const s = partidaNoMeio();
  assert.equal(s.ativoDesde, T0);
  const salvo = partidaParaJson(s, T0 + 4 * 60_000);
  const volta = partidaDoJson(JSON.parse(JSON.stringify(salvo)));
  assert.equal(volta.tempoAtivoMs, 4 * 60_000);
  assert.equal(volta.ativoDesde, null, "volta pausada: o tempo fora do jogo não conta");
  assert.equal(tempoAtivoMs(volta, T0 + 60 * 60_000), 4 * 60_000);
});

test("guardar não muda a sessão em jogo (o relógio dela continua correndo)", () => {
  const s = partidaNoMeio();
  const antes = JSON.stringify({ ...s, mapa: { ...s.mapa, nevoas: null } });
  partidaParaJson(s, T0 + 60_000);
  assert.equal(JSON.stringify({ ...s, mapa: { ...s.mapa, nevoas: null } }), antes);
  assert.equal(s.ativoDesde, T0);
});

test("versão e lixo: formato desconhecido, sessão estragada ou vazio não viram partida (null)", () => {
  const bom = partidaParaJson(partidaNoMeio(), T0 + 1000);
  assert.equal(bom.versao, PARTIDA_VERSAO);
  assert.equal(partidaDoJson({ ...bom, versao: 999 }), null);
  assert.equal(partidaDoJson({ ...bom, sessao: { id: "x" } }), null);
  for (const lixo of [null, undefined, "texto", 42, [], {}]) assert.equal(partidaDoJson(lixo), null);
  const terminada = partidaParaJson({ ...partidaNoMeio(), fase: "fim", fim: new Date(T0 + 1000).toISOString() }, T0 + 2000);
  assert.equal(partidaDoJson(terminada), null, "partida terminada não se continua (ela já gravou a sessão)");
});

test("partida salva antes do 006 do treino (itens antigos) volta com os itens no formato novo", () => {
  const s = partidaNoMeio();
  const velho = partidaParaJson({ ...s, treino: { ...treino, itens: [{ tipo: "Força", exercicio: "Agachamento", repeticoes: 12 }] } }, T0 + 1000);
  const volta = partidaDoJson(JSON.parse(JSON.stringify(velho)));
  assert.deepEqual(volta.treino.itens, [{ tipo: "bloco", series: 1, modo: "voltas", exercicios: [{ exercicio_id: null, nome: "Agachamento", medida: "repeticoes", quantidade: 12 }] }]);
});

test("as regras da partida salva não tocam no navegador", () => {
  const s = partidaNoMeio();
  const armadilha = armarNavegador();
  try { partidaDoJson(JSON.parse(JSON.stringify(partidaParaJson(s, T0 + 1000)))); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
});
