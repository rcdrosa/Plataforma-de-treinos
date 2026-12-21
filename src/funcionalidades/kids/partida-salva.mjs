// Planeta Terrinha: a partida salva de uma criança (REGRAS v3, seção 10; D6). Regras puras.
// Vai para kids_partidas_salvas (uma por criança; no modo local, terra-kids-partidas-v1) ao clicar "Continuar mais
// tarde" e, sozinha, ao fim de cada parada e ao trocar de aba. Guarda a sessão INTEIRA (sessaoParaJson): cena,
// posição, névoa, missão do dado, paradas feitas, parada aberta, eventos, tempo ativo, personagem, treino e o item
// da fila. Volta pausada: o tempo fora do jogo não conta.
import { pausarRelogio, sessaoDoJson, sessaoParaJson } from "./sessao.mjs";

/** Versão do formato do estado (a coluna `versao` de kids_partidas_salvas). Só se lê a versão conhecida. */
export const PARTIDA_VERSAO = 1;

/** Sessão em jogo -> objeto JSON da partida. Não muda a sessão (o relógio dela continua correndo no jogo). */
export function partidaParaJson(sessao, agora) {
  return { versao: PARTIDA_VERSAO, sessao: sessaoParaJson(pausarRelogio(sessao, agora)) };
}

/** Objeto JSON da partida -> sessão pausada, ou null (formato desconhecido, estragado ou partida já terminada). */
export function partidaDoJson(obj) {
  if (!obj || typeof obj !== "object" || obj.versao !== PARTIDA_VERSAO) return null;
  const sessao = sessaoDoJson(obj.sessao);
  if (!sessao || sessao.fase !== "jogo") return null;
  return { ...sessao, ativoDesde: null, salva: false };
}
