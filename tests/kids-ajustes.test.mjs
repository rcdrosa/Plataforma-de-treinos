// Jogo Kids, ajustes depois do primeiro teste do Vinicius (21/12/2026). Regras puras, sem navegador:
//   - névoa: onde o personagem passou fica 255 (aberto de vez), sem células "meio abertas" que nunca chegam a 255;
//   - teclado: com o foco numa caixa de texto ou com uma janela modal aberta, W A S D e as setas não andam;
//   - minimapa: ~3x maior (cada cena com ~200 px de largura numa tela de 1920 px), sem cobrir personagem nem placar.
import assert from "node:assert/strict";
import test from "node:test";
import { celulaDoPonto, criarNevoa, NEVOA_COLUNAS, nevoaDoTexto, nevoaParaTexto, revelarEmVolta } from "../src/funcionalidades/kids/nevoa.mjs";
import { alvoDeTexto, tecladoOcupado, vetorDasTeclas } from "../src/funcionalidades/kids/movimento.mjs";
import { layoutMinimapa } from "../src/funcionalidades/kids/motor/minimapa.mjs";

const RAIO = 15; // o padrão do treino (NEVOA.padrao)

test("névoa: o caminho andado fica 255 e nenhuma célula fica 'meio aberta'", () => {
  const n = criarNevoa();
  // anda 300 px para a direita, de 2 em 2 px (como os quadros do jogo)
  for (let x = 600; x <= 900; x += 2) revelarEmVolta(n, x, 620, RAIO);
  for (let x = 600; x <= 900; x += 25) {
    const [i, j] = celulaDoPonto(x, 620);
    assert.equal(n[j * NEVOA_COLUNAS + i], 255, `o ponto ${x},620 por onde passou está aberto de vez`);
  }
  const meio = [...n].filter((v) => v > 0 && v < 255).length;
  assert.equal(meio, 0, "nenhuma célula fica entre coberta e aberta (essas nunca chegavam a 255)");
  // a largura aberta em volta do caminho continua a de antes (até ~0,7 do raio, onde antes ficava a metade)
  const [ic, jc] = celulaDoPonto(750, 620);
  assert.equal(n[(jc + Math.floor(RAIO * 0.6)) * NEVOA_COLUNAS + ic], 255, "dentro do raio de visão: aberto");
  assert.equal(n[(jc + RAIO + 1) * NEVOA_COLUNAS + ic], 0, "fora do raio: coberto");
});

test("névoa: o que abriu continua aberto depois de guardar e ler (recarregar a página)", () => {
  const n = criarNevoa();
  for (let y = 300; y <= 700; y += 3) revelarEmVolta(n, 400, y, RAIO);
  const lida = nevoaDoTexto(nevoaParaTexto(n));
  assert.deepEqual([...lida], [...n]);
  const [i, j] = celulaDoPonto(400, 500);
  assert.equal(lida[j * NEVOA_COLUNAS + i], 255);
});

test("névoa: jogo guardado antes do conserto (células parciais) volta com o que já contava como visto aberto de vez", () => {
  const antiga = criarNevoa();
  antiga[0] = 255; antiga[1] = 200; antiga[2] = 128; antiga[3] = 127; antiga[4] = 20;
  const lida = nevoaDoTexto(nevoaParaTexto(antiga));
  assert.deepEqual([...lida.slice(0, 6)], [255, 255, 255, 0, 0, 0]);
});

// elementos falsos, do jeito que o navegador mostra (só o que a regra lê)
const el = (tagName, extra = {}) => ({ tagName, isContentEditable: false, ...extra });
const doc = ({ ativo = el("BODY"), modal = false } = {}) => ({ activeElement: ativo, querySelector: (sel) => (modal && sel.includes("aria-modal") ? el("DIV") : null) });

test("teclado: caixa de texto, área de texto, lista, campo editável não andam o personagem", () => {
  for (const alvo of [el("INPUT"), el("TEXTAREA"), el("SELECT"), el("DIV", { isContentEditable: true })]) {
    assert.equal(alvoDeTexto(alvo), true, alvo.tagName);
    assert.equal(tecladoOcupado(doc({ ativo: alvo })), true, `foco em ${alvo.tagName}`);
  }
  assert.equal(alvoDeTexto(el("BUTTON")), false);
  assert.equal(alvoDeTexto(el("CANVAS")), false);
  assert.equal(alvoDeTexto(null), false);
  assert.equal(tecladoOcupado(doc()), false, "foco no jogo: anda");
  assert.equal(tecladoOcupado(doc({ modal: true })), true, "janela por cima do jogo (ex.: Registrar erro): não anda");
});

test("teclado: A anda para a esquerda e D para a direita (setas também)", () => {
  assert.deepEqual(vetorDasTeclas(new Set(["a"])), { dx: -1, dy: 0 });
  assert.deepEqual(vetorDasTeclas(new Set(["d"])), { dx: 1, dy: 0 });
  assert.deepEqual(vetorDasTeclas(new Set(["arrowleft"])), { dx: -1, dy: 0 });
  assert.deepEqual(vetorDasTeclas(new Set(["arrowright"])), { dx: 1, dy: 0 });
});

test("minimapa: cada cena com ~200 px numa tela de 1920 px, proporcional nas menores, sem cobrir personagem nem placar", () => {
  const grande = layoutMinimapa(1920, 1080);
  assert.ok(Math.abs(grande.cena - 200) <= 2, `1920 px: ${grande.cena}`);
  const pequena = layoutMinimapa(1280, 720);
  assert.ok(Math.abs(pequena.cena - 1280 * 200 / 1920) <= 2, `1280 px: ${pequena.cena}`);
  for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720], [1024, 768], [800, 600]]) {
    const m = layoutMinimapa(w, h);
    // o personagem fica no centro da tela (a câmera o segue); folga de 80 px em volta dele
    const cobrePersonagem = m.x < w / 2 + 80 && m.x + m.largura > w / 2 - 80 && m.y < h / 2 + 80 && m.y + m.altura > h / 2 - 80;
    assert.equal(cobrePersonagem, false, `${w}x${h}: não cobre o personagem`);
    // o placar fica no canto de cima à esquerda, com até 300 px + 12 px de margem
    assert.ok(m.x > 12 + 300 + 8, `${w}x${h}: não cobre o placar`);
    assert.ok(m.x + m.largura <= w && m.y >= 0, `${w}x${h}: cabe na tela`);
  }
});
