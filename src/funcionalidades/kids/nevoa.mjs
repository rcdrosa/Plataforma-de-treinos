// Jogo Kids: névoa clara de nuvens (o que o personagem já viu fica aberto) e a NÉVOA GENTIL.
// Regra pura. A névoa de cada cena é uma grade de 209 x 118 células (cada célula ~8 px do cenário), igual ao
// minimapa do protótipo; o valor da célula vai de 0 (coberta) a 255 (aberta).
//
// Névoa gentil (regra de 20/12/2026): "estrutura" = cada pedaço do cenário que fica entre caminhos (região conexa fora
// das máscaras de caminho). Quando 80% da estrutura, ou 80% do caminho em volta dela, já foi visto, a estrutura inteira
// aparece. Ela NUNCA abre caminho novo: só as células da estrutura.
import { ALTURA_CENA, LARGURA_CENA } from "./mascara.mjs";

/** C3: a cena aparece com névoa? (lista CENAS_SEM_NEVOA da temporada; sem a lista, todas têm névoa) */
export function cenaTemNevoa(cena, semNevoa = []) {
  return !(Array.isArray(semNevoa) && semNevoa.includes(cena));
}
/** C3: o ponto da cena já aparece (marca de parada, bichinho)? Na cena sem névoa, sempre; nas outras, célula aberta. */
export function pontoVisivelNaCena(nevoa, cena, x, y, semNevoa = []) {
  if (!cenaTemNevoa(cena, semNevoa)) return true;
  const [i, j] = celulaDoPonto(x, y);
  return (nevoa?.[j * NEVOA_COLUNAS + i] ?? 0) >= VISTA;
}

export const NEVOA_COLUNAS = 209;
export const NEVOA_LINHAS = 118;
const VISTA = 128;

export function criarNevoa() {
  return new Uint8Array(NEVOA_COLUNAS * NEVOA_LINHAS);
}

/** Célula da grade onde fica o ponto (x, y) do cenário. */
export function celulaDoPonto(x, y) {
  return [Math.max(0, Math.min(NEVOA_COLUNAS - 1, Math.floor(x / LARGURA_CENA * NEVOA_COLUNAS))), Math.max(0, Math.min(NEVOA_LINHAS - 1, Math.floor(y / ALTURA_CENA * NEVOA_LINHAS)))];
}

/** Fração do raio que abre de vez (antes, a 0,7 do raio a célula ficava pela metade: a largura aberta é a mesma). */
export const ABERTO_ATE = 0.7;

/**
 * Abre a névoa em volta de (x, y). Cada célula fica 0 (coberta) ou 255 (aberta de vez): até 21/12/2026 a borda era
 * guardada como valores parciais, e as faixas dos lados do caminho ficavam "meio abertas" para sempre (nunca chegavam
 * a 255). A borda suave agora é só do desenho (motor-mapa.mjs). Devolve true se algo mudou.
 */
export function revelarEmVolta(nevoa, x, y, raio) {
  const gx = x / LARGURA_CENA * NEVOA_COLUNAS, gy = y / ALTURA_CENA * NEVOA_LINHAS;
  const r = Math.max(1, raio) * ABERTO_ATE;
  let mudou = false;
  for (let j = Math.max(0, Math.floor(gy - r)); j <= Math.min(NEVOA_LINHAS - 1, Math.ceil(gy + r)); j += 1) {
    for (let i = Math.max(0, Math.floor(gx - r)); i <= Math.min(NEVOA_COLUNAS - 1, Math.ceil(gx + r)); i += 1) {
      if (Math.hypot(i + 0.5 - gx, j + 0.5 - gy) > r) continue;
      const k = j * NEVOA_COLUNAS + i;
      if (nevoa[k] !== 255) { nevoa[k] = 255; mudou = true; }
    }
  }
  return mudou;
}

export function revelarTudo(nevoa) {
  nevoa.fill(255);
}

/** Fração aberta (células com valor >= 128) de uma lista de células. */
export function fracaoVista(nevoa, celulas) {
  if (!celulas.length) return 0;
  let n = 0;
  for (const k of celulas) if (nevoa[k] >= VISTA) n += 1;
  return n / celulas.length;
}

/**
 * Estruturas da cena a partir da máscara de caminho. Uma célula é "caminho" quando pelo menos 20% dos pixels dela são
 * andáveis. Estrutura = região conexa (vizinhança de 4) de células que não são caminho. `volta` = células de caminho
 * encostadas na estrutura (vizinhança de 8). Devolve { caminho: Uint8Array, estruturas: [{ celulas, volta }] }.
 */
export function estruturasDaCena(mascara) {
  const C = NEVOA_COLUNAS, L = NEVOA_LINHAS;
  const caminho = new Uint8Array(C * L);
  const cw = mascara.largura / C, ch = mascara.altura / L;
  for (let j = 0; j < L; j += 1) {
    for (let i = 0; i < C; i += 1) {
      const x0 = Math.floor(i * cw), x1 = Math.floor((i + 1) * cw), y0 = Math.floor(j * ch), y1 = Math.floor((j + 1) * ch);
      let n = 0, total = 0;
      for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) { total += 1; n += mascara.dados[y * mascara.largura + x]; }
      caminho[j * C + i] = total && n / total >= 0.2 ? 1 : 0;
    }
  }
  const rotulo = new Int32Array(C * L).fill(-1);
  const estruturas = [];
  const fila = new Int32Array(C * L);
  for (let k0 = 0; k0 < C * L; k0 += 1) {
    if (caminho[k0] || rotulo[k0] >= 0) continue;
    const id = estruturas.length; let ini = 0, fim = 0;
    rotulo[k0] = id; fila[fim++] = k0;
    const celulas = [];
    while (ini < fim) {
      const k = fila[ini++]; celulas.push(k);
      const i = k % C, j = (k / C) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= C || jj >= L) continue;
        const v = jj * C + ii;
        if (caminho[v] || rotulo[v] >= 0) continue;
        rotulo[v] = id; fila[fim++] = v;
      }
    }
    const volta = new Set();
    for (const k of celulas) {
      const i = k % C, j = (k / C) | 0;
      for (let dj = -1; dj <= 1; dj += 1) for (let di = -1; di <= 1; di += 1) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= C || jj >= L) continue;
        const v = jj * C + ii;
        if (caminho[v]) volta.add(v);
      }
    }
    estruturas.push({ celulas: Int32Array.from(celulas), volta: Int32Array.from(volta) });
  }
  return { caminho, estruturas };
}

/**
 * Aplica a névoa gentil: cada estrutura com >= `limiar` dela vista, ou >= `limiar` do caminho em volta visto, abre
 * inteira (só as células da estrutura). Devolve quantas estruturas abriram agora.
 */
export function aplicarNevoaGentil(nevoa, estruturas, limiar = 0.8) {
  let abriu = 0;
  for (const e of estruturas) {
    let jaAberta = true;
    for (const k of e.celulas) if (nevoa[k] < 255) { jaAberta = false; break; }
    if (jaAberta) continue;
    if (fracaoVista(nevoa, e.celulas) >= limiar || (e.volta.length && fracaoVista(nevoa, e.volta) >= limiar)) {
      for (const k of e.celulas) nevoa[k] = 255;
      abriu += 1;
    }
  }
  return abriu;
}

/** Névoa -> texto curto para guardar (sequências de valor repetido + base64). */
export function nevoaParaTexto(nevoa) {
  const pares = [];
  for (let k = 0; k < nevoa.length;) {
    const v = nevoa[k]; let n = 1;
    while (k + n < nevoa.length && nevoa[k + n] === v && n < 255) n += 1;
    pares.push(v, n); k += n;
  }
  let s = "";
  for (const b of pares) s += String.fromCharCode(b);
  return btoa(s);
}

/** Texto guardado -> névoa. Texto estragado ou de outro tamanho: névoa nova (coberta), sem erro. */
export function nevoaDoTexto(texto) {
  const nevoa = criarNevoa();
  if (typeof texto !== "string" || !texto) return nevoa;
  try {
    const s = atob(texto); let k = 0;
    for (let p = 0; p + 1 < s.length; p += 2) {
      const v = s.charCodeAt(p), n = s.charCodeAt(p + 1);
      if (k + n > nevoa.length) return criarNevoa();
      // jogo guardado antes de 21/12/2026 tinha células parciais: o que já contava como visto (>= 128) abre de vez
      nevoa.fill(v >= VISTA ? 255 : 0, k, k + n); k += n;
    }
    return k === nevoa.length ? nevoa : criarNevoa();
  } catch { return criarNevoa(); }
}
