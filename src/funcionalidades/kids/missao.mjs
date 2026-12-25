// Planeta Terrinha: o dado da missão e o sorteio das paradas. Regras puras (sem navegador), testadas em
// tests/kids-regras.test.mjs.
//
// Dado (REGRAS v3, seções 7 e 12): sempre um D20 com as faces 1..N+2 repetidas (N = BLOCOS do treino da vez; antes dos
// blocos, relato de 23/12/2026 02:26, eram os exercícios: o treino antigo lê cada exercício como 1 bloco), e
// o resultado é SEMPRE N. A divisão saiu do dado: DIVISAO_MISSAO (baús = arredondar para cima N/2, monstros = o
// resto), +1 figurinha. A semente só sorteia os lugares das paradas.
import { BIOMAS, DADO_FACES, DIVISAO_MISSAO, LUGARES_PARADA, LUGARES_REAIS, MAX_BLOCOS, SEQUENCIAS_MONSTRO, TAREFINHAS } from "./config/temporada-1.mjs";
import { itensLidos } from "./itens-treino.mjs";
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";

/** Gerador de números (mulberry32) a partir de uma semente inteira: o mesmo sorteio se repete com a mesma semente. */
export function criarAleatorio(semente) {
  let a = (Number(semente) >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Semente nova (no navegador, do gerador criptográfico). */
export function sementeNova(cripto = globalThis.crypto) {
  const v = new Uint32Array(1);
  cripto.getRandomValues(v);
  return v[0] || 1;
}

function totalDeBlocos(n) {
  const total = Math.floor(Number(n));
  if (!(total >= 1)) throw new Error("o treino precisa de pelo menos 1 bloco");
  if (total > MAX_BLOCOS) throw new Error(`o treino tem no máximo ${MAX_BLOCOS} blocos`);
  return total;
}

/**
 * As 20 faces do dado para um treino de N blocos: os números 1..N+2 (no máximo 1..20) repetidos por igual até
 * encher as 20 faces. O N aparece pelo menos uma vez.
 */
export function facesDoDado(n) {
  const total = totalDeBlocos(n);
  const maior = Math.min(total + 2, DADO_FACES);
  return Array.from({ length: DADO_FACES }, (_, i) => (i % maior) + 1);
}

/** Índice da face em que o dado para: a primeira que mostra N (o resultado é sempre N). */
export function faceDoResultado(faces, n) {
  const i = faces.indexOf(Math.floor(Number(n)));
  if (i < 0) throw new Error(`o dado não tem a face ${n}`);
  return i;
}

/** Divide N blocos entre baús e monstros (DIVISAO_MISSAO) e sempre +1 figurinha. N = 1: 1 baú, 0 monstro. */
export function dividirMissao(n) {
  const total = totalDeBlocos(n);
  const baus = Math.min(total, Math.max(1, Math.ceil(total * DIVISAO_MISSAO.fracaoBaus)));
  return { baus, monstros: total - baus, figurinha: 1 };
}

function embaralhar(lista, aleatorio) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(aleatorio() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Sorteia as paradas: cada parada vai para um lugar marcado (config LUGARES_PARADA), espalhadas pelos biomas em
 * rodízio (nenhum bioma recebe 2 a mais que outro), sem repetir lugar. Baús ganham um lugar do mundo real (charada
 * e senha); monstros ganham uma sequência de jogadas e uma tarefinha. O bloco NÃO fica preso à parada: a k-ésima
 * parada de exercício que a criança encontra recebe o k-ésimo bloco da prescrição (na ordem do professor, sem sortear).
 */
export function sortearParadas({ baus, monstros, figurinha = 1 }, aleatorio, lugares = LUGARES_PARADA, biomas = BIOMAS) {
  const tipos = embaralhar([...Array(baus).fill("bau"), ...Array(monstros).fill("monstro"), ...Array(figurinha).fill("figurinha")], aleatorio);
  const ordem = embaralhar(biomas, aleatorio);
  const livres = Object.fromEntries(biomas.map((b) => [b, embaralhar(propriaDe(lugares, b) || [], aleatorio)]));
  const capacidade = biomas.reduce((s, b) => s + livres[b].length, 0);
  if (tipos.length > capacidade) throw new Error(`lugares insuficientes: ${tipos.length} paradas para ${capacidade} lugares`);
  const reais = embaralhar(LUGARES_REAIS, aleatorio);
  let iReal = 0, k = 0;
  const paradas = [];
  for (const tipo of tipos) {
    let bioma = ordem[k % ordem.length];
    while (!livres[bioma].length) { k += 1; bioma = ordem[k % ordem.length]; }
    k += 1;
    const lugar = livres[bioma].shift();
    const parada = { id: `${bioma}-${lugar.n}`, tipo, bioma, n: lugar.n, x: lugar.x, y: lugar.y };
    if (tipo === "bau") { parada.lugarReal = reais[iReal % reais.length].id; iReal += 1; }
    if (tipo === "monstro") {
      parada.sequencia = Math.floor(aleatorio() * SEQUENCIAS_MONSTRO.length);
      parada.tarefinha = Math.floor(aleatorio() * TAREFINHAS.length);
    }
    paradas.push(parada);
  }
  return paradas;
}

/**
 * Missão completa de uma criança: o dado (sempre N = número de BLOCOS), a divisão e as paradas. `semente` refaz o mesmo
 * sorteio de lugares. Os itens passam pela leitura única (item plano ou antigo = 1 bloco).
 */
export function criarMissao(treino, semente) {
  const aleatorio = criarAleatorio(semente);
  const n = itensLidos(treino.itens).length;
  const divisao = dividirMissao(n);
  return { semente, dado: n, ...divisao, paradas: sortearParadas(divisao, aleatorio) };
}
