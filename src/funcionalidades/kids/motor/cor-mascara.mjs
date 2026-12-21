// Planeta Terrinha: a cor do unicórnio nas tiras da comemoração. Gira o matiz (hue-rotate) SÓ nos pixels em que a
// máscara é branca (o unicórnio); o Professor Terrinha não muda. Regra pura sobre os bytes RGBA (ImageData.data).

function rgbParaHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslParaRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, hh = (((h % 360) + 360) % 360) / 60, x = c * (1 - Math.abs((hh % 2) - 1)), m = l - c / 2;
  const [r, g, b] = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** Matiz (graus, 0 a 360) de uma cor RGB. */
export function matizDe(r, g, b) { return rgbParaHsl(r, g, b)[0]; }

/**
 * Devolve uma cópia de `rgba` com o matiz girado em `matiz` graus onde a máscara (mesmo tamanho) é branca (média
 * RGB >= 128 e alfa > 0). `matiz` 0 devolve uma cópia igual.
 */
export function colorirComMascara(rgba, mascara, matiz) {
  if (rgba.length !== mascara.length) throw new Error("a máscara tem de ter o tamanho da tira");
  const saida = new Uint8ClampedArray(rgba);
  if (!matiz) return saida;
  for (let i = 0; i < rgba.length; i += 4) {
    if (mascara[i + 3] === 0 || (mascara[i] + mascara[i + 1] + mascara[i + 2]) / 3 < 128 || rgba[i + 3] === 0) continue;
    const [h, s, l] = rgbParaHsl(rgba[i], rgba[i + 1], rgba[i + 2]);
    const [r, g, b] = hslParaRgb(h + matiz, s, l);
    saida[i] = r; saida[i + 1] = g; saida[i + 2] = b;
  }
  return saida;
}
