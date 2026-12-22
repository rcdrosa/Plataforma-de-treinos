// Relatos de 21/12/2026 (R1 e R2): "canto inferior esquerdo da Vila não tem como abrir" e o erro de gradiente.
// Regras puras, sem navegador:
//   - o intervalo de cada quadro do mapa nunca é negativo nem NaN (a causa do erro de gradiente da fumaça);
//   - andando por TODO o caminho alcançável de cada uma das 5 cenas, como o jogo anda (passoMovimento prende o
//     personagem a 8 px das bordas dos lados, 24 px do alto e 4 px de baixo) e revelando como o jogo revela
//     (revelarEmVolta + névoa gentil), 100% das células de caminho com algum ponto alcançável ficam abertas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { INICIO, NEVOA, SAIDAS } from "../src/funcionalidades/kids/config/temporada-1.mjs";
import { mascarasDaCena } from "../src/funcionalidades/kids/mapa.mjs";
import { ALTURA_CENA as H, LARGURA_CENA as W, regiaoAlcancavel } from "../src/funcionalidades/kids/mascara.mjs";
import { intervaloDoQuadro } from "../src/funcionalidades/kids/movimento.mjs";
import { aplicarNevoaGentil, criarNevoa, NEVOA_COLUNAS as C, NEVOA_LINHAS as L, revelarEmVolta } from "../src/funcionalidades/kids/nevoa.mjs";

test("intervalo do quadro: horário do quadro anterior ao último lido dá 0 (nunca negativo); NaN dá 0; mais de 50 ms fica 50 ms", () => {
  assert.equal(intervaloDoQuadro(1000, 1016), 0, "o quadro começou 16 ms antes de continuar(): 0, não -0,016");
  assert.equal(intervaloDoQuadro(1016, 1000), 0.016);
  assert.equal(intervaloDoQuadro(5000, 1000), 0.05, "aba escondida por 4 s: no máximo 50 ms");
  assert.equal(intervaloDoQuadro(Number.NaN, 1000), 0);
  assert.equal(intervaloDoQuadro(1000, undefined), 0);
});

test("proteção dos efeitos: o que lança é pulado, avisa UMA vez por efeito (com o erro) e os seguintes continuam", async () => {
  const { criarProtecao } = await import("../src/funcionalidades/kids/motor/protecao.mjs");
  const avisos = [];
  const protegido = criarProtecao((...a) => avisos.push(a));
  const rodou = [];
  for (let quadro = 0; quadro < 3; quadro += 1) {
    assert.equal(protegido("fumaça", () => { throw new TypeError("non-finite"); }), false);
    assert.equal(protegido("rio", () => rodou.push(quadro)), true);
  }
  assert.deepEqual(rodou, [0, 1, 2], "o efeito seguinte rodou em todos os quadros");
  assert.equal(avisos.length, 1, "um aviso só, não um por quadro");
  assert.match(avisos[0][0], /fumaça/);
  assert.ok(avisos[0][1] instanceof TypeError, "o erro original vai junto (com a pilha)");
});

// entrada de cada cena: a Vila pelo começo do jogo; as outras pela saída da Vila que leva a elas
const ENTRADAS = { vila: [INICIO.x, INICIO.y], ...Object.fromEntries(SAIDAS.vila.map((s) => [s.to, [s.ex, s.ey]])) };

for (const [cena, [ex, ey]] of Object.entries(ENTRADAS)) {
  test(`névoa da cena ${cena}: andando por todo o caminho alcançável, com o raio mínimo (${NEVOA.min}), toda célula de caminho alcançável abre`, async () => {
    const m = await mascarasDaCena(cena);
    const regiao = regiaoAlcancavel(m.andar, ex, ey);
    const nevoa = criarNevoa();
    const celulasAlcancaveis = new Set();
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        if (!regiao[y * W + x]) continue;
        celulasAlcancaveis.add(Math.min(L - 1, Math.floor(y / H * L)) * C + Math.min(C - 1, Math.floor(x / W * C)));
        // onde o personagem consegue ficar (passoMovimento) e de 2 em 2 px (o passo de um quadro é ~2 px)
        if (x < 8 || x > W - 8 || y < 24 || y > H - 4 || x % 2 || y % 2) continue;
        if (revelarEmVolta(nevoa, x, y, NEVOA.min)) aplicarNevoaGentil(nevoa, m.estruturas);
      }
    }
    const fechadas = [...celulasAlcancaveis].filter((k) => nevoa[k] !== 255);
    assert.ok(celulasAlcancaveis.size > 1000, `${celulasAlcancaveis.size} células de caminho alcançáveis`);
    assert.deepEqual(fechadas.map((k) => `${k % C},${(k / C) | 0}`), [], `células de caminho que nunca abrem em ${cena}`);
  });
}
