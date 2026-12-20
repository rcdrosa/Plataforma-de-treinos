// Jogo Kids: o dado da missão e o sorteio das paradas. Regras puras (sem navegador), testadas em
// tests/kids-regras.test.mjs.
//
// Regra do Circo (20/12): o dado SÓ divide os N exercícios do treino entre baús e monstros (1 exercício por parada),
// com pelo menos 1 de cada quando N >= 2, e sempre +1 figurinha. Cada criança tem o próprio sorteio.
import { BIOMAS, LUGARES_PARADA, LUGARES_REAIS, SEQUENCIAS_MONSTRO, TAREFINHAS } from "./config/temporada-1.mjs";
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

/** Face do dado (1 a 6). */
export function rolarDado(aleatorio) {
  return 1 + Math.floor(aleatorio() * 6);
}

/**
 * Divide N exercícios entre baús e monstros pela face do dado. N >= 2: baús = 1 + ((dado - 1) mod (N - 1)) (entre 1 e
 * N - 1), monstros = o resto. N = 1: face ímpar = baú, par = monstro. Sempre 1 figurinha.
 */
export function dividirMissao(n, dado) {
  const total = Math.floor(Number(n));
  if (!(total >= 1)) throw new Error("o treino precisa de pelo menos 1 exercício");
  const face = Math.min(6, Math.max(1, Math.floor(Number(dado)) || 1));
  if (total === 1) return face % 2 ? { baus: 1, monstros: 0, figurinha: 1 } : { baus: 0, monstros: 1, figurinha: 1 };
  const baus = 1 + ((face - 1) % (total - 1));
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
 * e senha); monstros ganham uma sequência de jogadas e uma tarefinha. O exercício NÃO fica preso à parada: a k-ésima
 * parada de exercício que a criança encontra recebe o k-ésimo exercício da prescrição.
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

/** Missão completa de uma criança: dado, divisão e paradas. `semente` permite refazer o mesmo sorteio. */
export function criarMissao(treino, semente) {
  const aleatorio = criarAleatorio(semente);
  const dado = rolarDado(aleatorio);
  const divisao = dividirMissao(treino.itens.length, dado);
  return { semente, dado, ...divisao, paradas: sortearParadas(divisao, aleatorio) };
}
