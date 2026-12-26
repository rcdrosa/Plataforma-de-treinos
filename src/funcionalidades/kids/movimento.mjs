// Jogo Kids: andar pelo mapa (setas ou W A S D), colisão com a máscara de caminho e troca de cena pela borda.
// Regras puras portadas do protótipo (prototipo-referencia.html: frame0 e tickTravel).
import { andavel, ALTURA_CENA, LARGURA_CENA } from "./mascara.mjs";

/** Maior intervalo de um quadro (aba escondida, computador ocupado): o personagem não "pula". */
const INTERVALO_MAXIMO = 0.05;

/**
 * Intervalo do quadro em segundos, entre 0 e 0,05. `agora` = horário que o navegador passa ao requestAnimationFrame;
 * `ultimo` = o do quadro anterior (ou o performance.now() lido ao continuar). O horário do quadro é o do COMEÇO do
 * quadro e pode ser anterior ao performance.now() lido em continuar(): sem este piso o primeiro quadro tinha
 * intervalo negativo, e a fumaça da Vila fazia Math.pow(idade negativa, 0.8) = NaN no raio do gradiente
 * (relatos de 21/12/2026). NaN (ou valor que falta) também vira 0.
 */
export function intervaloDoQuadro(agora, ultimo) {
  const dt = (agora - ultimo) / 1000;
  return Number.isFinite(dt) ? Math.max(0, Math.min(INTERVALO_MAXIMO, dt)) : 0;
}

/** Direções do atlas do personagem (linhas do uni.png): 0 S, 1 N, 2 E, 3 W, 4 SE, 5 SW, 6 NE, 7 NW. */
export function direcaoDoMovimento(dx, dy, atual = 0) {
  if (!dx && !dy) return atual;
  const ax = Math.abs(dx), ay = Math.abs(dy);
  const h = ax > 0.35 ? (dx > 0 ? 1 : -1) : 0, v = ay > 0.35 ? (dy > 0 ? 1 : -1) : 0;
  if (h && v) return v > 0 ? (h > 0 ? 4 : 5) : (h > 0 ? 6 : 7);
  if (h) return h > 0 ? 2 : 3;
  return v > 0 ? 0 : 1;
}

/** O elemento recebe texto (caixa, área de texto, lista ou campo editável): as letras são dele, não do personagem. */
export function alvoDeTexto(el) {
  if (!el) return false;
  const tag = String(el.tagName || "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable === true;
}

/**
 * O teclado está com outra coisa: foco numa caixa de texto, ou uma janela modal aberta por cima do jogo
 * (ex.: "Registrar erro"). Nesses casos W A S D e as setas não andam o personagem.
 */
export function tecladoOcupado(doc) {
  if (!doc) return false;
  return alvoDeTexto(doc.activeElement) || Boolean(doc.querySelector('[aria-modal="true"]'));
}

/** Teclas apertadas (conjunto de nomes em minúsculas) -> vetor de direção (diagonal normalizada). */
export function vetorDasTeclas(teclas) {
  let dx = 0, dy = 0;
  if (teclas.has("arrowleft") || teclas.has("a")) dx -= 1;
  if (teclas.has("arrowright") || teclas.has("d")) dx += 1;
  if (teclas.has("arrowup") || teclas.has("w")) dy -= 1;
  if (teclas.has("arrowdown") || teclas.has("s")) dy += 1;
  if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
  return { dx, dy };
}

/**
 * Um passo: tenta andar; se bater, desliza pelo eixo que dá (como no protótipo). Fica sempre dentro do cenário.
 * Devolve { x, y, moveu, direcao }.
 */
export function passoMovimento({ x, y, direcao = 0 }, { dx, dy }, dt, velocidade, mascara) {
  const nx = Math.max(8, Math.min(LARGURA_CENA - 8, x + dx * velocidade * dt));
  const ny = Math.max(24, Math.min(ALTURA_CENA - 4, y + dy * velocidade * dt));
  let px = x, py = y;
  if (!mascara) { px = nx; py = ny; }
  else if (andavel(mascara, nx, ny)) { px = nx; py = ny; }
  else if (andavel(mascara, nx, y)) px = nx;
  else if (andavel(mascara, x, ny)) py = ny;
  const moveu = Math.abs(px - x) + Math.abs(py - y) > 0.01;
  return { x: px, y: py, moveu, direcao: direcaoDoMovimento(dx, dy, direcao) };
}

/** Distância até a borda (para rearmar a troca de cena: só depois de se afastar 50 px). */
export function distanciaDaBorda(x, y) {
  return Math.min(x - 8, LARGURA_CENA - 8 - x, y - 24, ALTURA_CENA - 4 - y);
}

/** A saída que o personagem está atravessando nesta cena, ou null. `saidas` = config SAIDAS[cena]. */
export function saidaAtingida(saidas, x, y) {
  for (const e of saidas || []) {
    const W = LARGURA_CENA, H = ALTURA_CENA;
    const atinge = (e.s === "N" && y <= 27 && Math.abs(x - e.c) < 80)
      || (e.s === "S" && y >= H - 8 && Math.abs(x - e.c) < 80)
      || (e.s === "W" && x <= 11 && Math.abs(y - e.c) < 80)
      || (e.s === "E" && x >= W - 11 && Math.abs(y - e.c) < 80);
    if (atinge) return e;
  }
  return null;
}

/**
 * Controle da travessia: depois de chegar numa cena nova, a borda fica "desarmada" até o personagem se afastar
 * 50 px (senão ele voltaria na hora). Devolve { armado, saida, fechada }.
 * «Mapas por treino» (M-20261225-02, item 1.6): `abertos` = os biomas do treino da vez. A saída para um bioma FECHADO
 * não atravessa (saida: null) e devolve `fechada` UMA vez (a borda desarma, como depois de uma travessia: só avisa de
 * novo depois de se afastar 50 px). Sem `abertos`: tudo aberto (como antes). A volta para a Vila nunca fecha.
 */
export function conferirTravessia({ armado, saidas, x, y, abertos }) {
  if (!armado) return { armado: distanciaDaBorda(x, y) > 50, saida: null, fechada: null };
  const saida = saidaAtingida(saidas, x, y);
  if (saida && Array.isArray(abertos) && saida.to !== "vila" && !abertos.includes(saida.to)) return { armado: false, saida: null, fechada: saida };
  return { armado: !saida, saida, fechada: null };
}
