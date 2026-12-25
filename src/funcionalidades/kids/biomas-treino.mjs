// Planeta Terrinha, «mapas por treino» (M-20261225-02, item 1): o professor escolhe em quais mapas (biomas) o treino
// acontece; as paradas só vão para eles. Regras puras (sem navegador), testadas em tests/kids-mapas.test.mjs.
// O treino guarda `biomas` (ids de BIOMAS, 1 a 4, sem repetir). A leitura é ÚNICA (biomasLidos) e é usada por todos
// que leem um treino: o repositório (nuvem e local), a sessão, a partida salva, a fila e a administração.
// Capacidade: cada parada vai para um lugar marcado (LUGARES_PARADA, 6 por bioma) e a missão tem N blocos + 1
// figurinha; com m mapas cabem 6·m − 1 blocos (calculado dos lugares, não fixo). O editor para também em MAX_BLOCOS.
import { BIOMAS, LUGARES_PARADA, MAX_BLOCOS } from "./config/temporada-1.mjs";
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";

/**
 * Os mapas do treino: só ids conhecidos, sem repetir, na ordem de BIOMAS. Ausente, vazio, que não é lista ou com
 * um mapa desconhecido = os 4 (o comportamento de antes deste lote). Sempre uma lista nova.
 */
export function biomasLidos(v) {
  if (!Array.isArray(v) || !v.length || !v.every((b) => typeof b === "string" && BIOMAS.includes(b))) return [...BIOMAS];
  return BIOMAS.filter((b) => v.includes(b));
}

/** Quantos blocos cabem nos mapas: os lugares de parada dos mapas menos a figurinha (6·m − 1). */
export function capacidadeDoTreino(biomas) {
  return biomasLidos(biomas).reduce((s, b) => s + (propriaDe(LUGARES_PARADA, b) || []).length, 0) - 1;
}

/** O limite do editor: a capacidade dos mapas, sem passar de MAX_BLOCOS. */
export function limiteDeBlocos(biomas) {
  return Math.min(capacidadeDoTreino(biomas), MAX_BLOCOS);
}

/** «Com 1 mapa cabem até 5 blocos.» / «Com 2 mapas, até 11 blocos.» */
export function textoDaCapacidade(biomas) {
  const m = biomasLidos(biomas).length, limite = limiteDeBlocos(biomas);
  return m === 1 ? `Com 1 mapa cabem até ${limite} blocos.` : `Com ${m} mapas, até ${limite} blocos.`;
}

/** «1 mapa» / «2 mapas» (o cartão do treino). */
export function textoDosMapas(biomas) {
  const m = biomasLidos(biomas).length;
  return m === 1 ? "1 mapa" : `${m} mapas`;
}

export const MENSAGEM_UM_MAPA = "Deixe pelo menos 1 mapa marcado.";

/**
 * A conferência do Salvar: null se cabe; senão a frase. Lista vazia = recusa (pelo menos 1 mapa); sem o campo (não
 * é lista) = os 4 mapas.
 */
export function erroDosBiomas(biomas, nBlocos) {
  if (Array.isArray(biomas) && !biomas.length) return MENSAGEM_UM_MAPA;
  return Number(nBlocos) > limiteDeBlocos(biomas) ? textoDaCapacidade(biomas) : null;
}

/**
 * Marcar ou desmarcar um mapa no editor (ou no começo do jogo). Desmarcar recusa se ficaria sem mapa ou se os blocos
 * não caberiam nos que sobram (diz quantos cabem). Devolve { biomas, aviso }.
 */
export function alternarBioma(biomas, bioma, nBlocos) {
  const atuais = biomasLidos(biomas);
  if (!BIOMAS.includes(bioma)) return { biomas: atuais, aviso: null };
  if (!atuais.includes(bioma)) return { biomas: BIOMAS.filter((b) => b === bioma || atuais.includes(b)), aviso: null };
  const resto = atuais.filter((b) => b !== bioma);
  if (!resto.length) return { biomas: atuais, aviso: MENSAGEM_UM_MAPA };
  if (Number(nBlocos) > limiteDeBlocos(resto)) return { biomas: atuais, aviso: textoDaCapacidade(resto) };
  return { biomas: resto, aviso: null };
}
