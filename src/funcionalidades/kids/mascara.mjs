// Jogo Kids: máscaras de caminho (onde o personagem pode andar). Regra pura: roda igual no navegador e no Node.
//
// As máscaras vêm de dados/mascaras-caminho.mjs (PNG 1672x941 em base64, tons de cinza: claro = caminho).
// Aqui elas viram um Uint8Array (1 = andável) para colisão, para conferir que as paradas são alcançáveis a partir
// da entrada do bioma e para a névoa gentil (as "estruturas" são o que fica fora do caminho).

export const LARGURA_CENA = 1672;
export const ALTURA_CENA = 941;

function bytesDoBase64(base64) {
  const texto = atob(base64);
  const bytes = new Uint8Array(texto.length);
  for (let i = 0; i < texto.length; i += 1) bytes[i] = texto.charCodeAt(i);
  return bytes;
}

async function descomprimir(bytes) {
  // zlib (o formato do IDAT do PNG): DecompressionStream existe no Chrome e no Node 18+
  const fluxo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}

const CANAIS = { 0: 1, 2: 3, 4: 2, 6: 4 };

/** PNG (8 bits por canal, sem entrelaçamento) -> { largura, altura, canais, pixels } com o primeiro canal de cada pixel. */
export async function decodificarPng(bytes) {
  const sinal = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!sinal.every((b, i) => bytes[i] === b)) throw new Error("não é um PNG");
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 8, largura = 0, altura = 0, profundidade = 0, tipoCor = 0, entrelacado = 0;
  const partes = [];
  while (pos < bytes.length) {
    const tamanho = dv.getUint32(pos); const tipo = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
    const dados = bytes.subarray(pos + 8, pos + 8 + tamanho);
    if (tipo === "IHDR") { largura = dv.getUint32(pos + 8); altura = dv.getUint32(pos + 12); profundidade = bytes[pos + 16]; tipoCor = bytes[pos + 17]; entrelacado = bytes[pos + 20]; }
    else if (tipo === "IDAT") partes.push(dados);
    else if (tipo === "IEND") break;
    pos += 12 + tamanho;
  }
  const canais = CANAIS[tipoCor];
  if (profundidade !== 8 || !canais || entrelacado) throw new Error(`PNG não suportado (profundidade ${profundidade}, cor ${tipoCor}, entrelaçado ${entrelacado})`);
  const total = partes.reduce((s, p) => s + p.length, 0); const junto = new Uint8Array(total);
  let o = 0; for (const p of partes) { junto.set(p, o); o += p.length; }
  const cru = await descomprimir(junto);
  const linha = largura * canais; const atual = new Uint8Array(linha); const anterior = new Uint8Array(linha);
  const pixels = new Uint8Array(largura * altura);
  for (let y = 0; y < altura; y += 1) {
    const base = y * (linha + 1), filtro = cru[base];
    for (let i = 0; i < linha; i += 1) {
      const x = cru[base + 1 + i], a = i >= canais ? atual[i - canais] : 0, b = anterior[i], c = i >= canais ? anterior[i - canais] : 0;
      let v;
      if (filtro === 0) v = x;
      else if (filtro === 1) v = x + a;
      else if (filtro === 2) v = x + b;
      else if (filtro === 3) v = x + ((a + b) >> 1);
      else if (filtro === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      else throw new Error(`filtro PNG ${filtro} inválido`);
      atual[i] = v & 255;
    }
    for (let xx = 0; xx < largura; xx += 1) pixels[y * largura + xx] = atual[xx * canais];
    anterior.set(atual);
  }
  return { largura, altura, canais, pixels };
}

/** data:image/png;base64,... -> máscara { largura, altura, dados } (dados[i] = 1 onde o tom é claro, > 127). */
export async function decodificarMascara(dataUri) {
  const base64 = String(dataUri || "").replace(/^data:image\/png;base64,/, "");
  const png = await decodificarPng(bytesDoBase64(base64));
  const dados = new Uint8Array(png.largura * png.altura);
  for (let i = 0; i < dados.length; i += 1) dados[i] = png.pixels[i] > 127 ? 1 : 0;
  return { largura: png.largura, altura: png.altura, dados };
}

/** União de duas máscaras do mesmo tamanho (caminho + trechos que passam por baixo de pontes: os dois são andáveis). */
export function unirMascaras(a, b) {
  if (!b) return a;
  const dados = new Uint8Array(a.dados.length);
  for (let i = 0; i < dados.length; i += 1) dados[i] = a.dados[i] | b.dados[i];
  return { largura: a.largura, altura: a.altura, dados };
}

/** O ponto (em px do cenário) fica sobre o caminho? Fora do cenário: não. */
export function andavel(mascara, x, y) {
  if (!mascara) return true;
  const xi = x | 0, yi = y | 0;
  return xi >= 0 && yi >= 0 && xi < mascara.largura && yi < mascara.altura && mascara.dados[yi * mascara.largura + xi] === 1;
}

/** Ponto andável mais perto (espiral até `raio` px); sem nenhum, devolve null. */
export function pontoAndavelProximo(mascara, x, y, raio = 60) {
  if (andavel(mascara, x, y)) return [x, y];
  for (let r = 1; r <= raio; r += 1) {
    for (let a = 0; a < 6.2832; a += 0.25 / Math.max(1, r / 8)) {
      const xx = Math.round(x + Math.cos(a) * r), yy = Math.round(y + Math.sin(a) * r);
      if (andavel(mascara, xx, yy)) return [xx, yy];
    }
  }
  return null;
}

/**
 * Pixels alcançáveis andando pelo caminho a partir de (x, y) (vizinhança de 4). Devolve Uint8Array (1 = alcança).
 * Usado nos testes (toda parada tem de ser alcançável a partir da entrada do bioma) e na conferência dos lugares.
 */
export function regiaoAlcancavel(mascara, x, y) {
  const { largura, altura, dados } = mascara;
  const visto = new Uint8Array(largura * altura);
  const inicio = pontoAndavelProximo(mascara, x, y, 30);
  if (!inicio) return visto;
  const fila = new Int32Array(largura * altura);
  let ini = 0, fim = 0;
  const k0 = (inicio[1] | 0) * largura + (inicio[0] | 0);
  visto[k0] = 1; fila[fim++] = k0;
  while (ini < fim) {
    const k = fila[ini++], xx = k % largura;
    const viz = [xx > 0 ? k - 1 : -1, xx < largura - 1 ? k + 1 : -1, k - largura, k + largura];
    for (const v of viz) {
      if (v < 0 || v >= dados.length || visto[v] || !dados[v]) continue;
      visto[v] = 1; fila[fim++] = v;
    }
  }
  return visto;
}

/** O ponto (x, y) está dentro da região (raio de tolerância de 3 px, para pontos marcados a olho na borda do caminho). */
export function pontoNaRegiao(mascara, regiao, x, y, tolerancia = 3) {
  for (let dy = -tolerancia; dy <= tolerancia; dy += 1) {
    for (let dx = -tolerancia; dx <= tolerancia; dx += 1) {
      const xi = (x | 0) + dx, yi = (y | 0) + dy;
      if (xi < 0 || yi < 0 || xi >= mascara.largura || yi >= mascara.altura) continue;
      if (regiao[yi * mascara.largura + xi]) return true;
    }
  }
  return false;
}
