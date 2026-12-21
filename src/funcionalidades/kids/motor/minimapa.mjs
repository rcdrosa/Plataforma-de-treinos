// Jogo Kids: posição e tamanho do minimapa em cruz (em px de tela, CSS), no canto de cima à direita.
// Cada cena tem ~200 px de largura numa tela de 1920 px (3x o tamanho de antes), proporcional nas telas menores,
// sem cobrir o placar (canto de cima à esquerda, até 312 px) nem o personagem (centro da tela, a câmera o segue).
import { NEVOA_COLUNAS as FW, NEVOA_LINHAS as FH } from "../nevoa.mjs";

const PROPORCAO = 200 / 1920;
const PAD = 10, GAP = 2;
const PLACAR = 12 + 300 + 8; // margem + largura máxima do placar + folga
const FOLGA_PERSONAGEM = 80;

export function layoutMinimapa(largura, altura) {
  const alturaDe = (c) => Math.round(c * FH / FW);
  const caixa = (c) => ({ w: 3 * c + 2 * GAP, h: 3 * alturaDe(c) + 2 * GAP });
  let cena = Math.round(largura * PROPORCAO);
  // não cobre o placar
  cena = Math.min(cena, Math.floor((largura - PLACAR - PAD - 2 * GAP) / 3));
  // não chega no personagem: ou fica toda à direita do centro, ou toda acima dele
  const cabeAoLado = (c) => largura - caixa(c).w - PAD > largura / 2 + FOLGA_PERSONAGEM;
  const cabeAcima = (c) => PAD + caixa(c).h < altura / 2 - FOLGA_PERSONAGEM;
  while (cena > 20 && !cabeAoLado(cena) && !cabeAcima(cena)) cena -= 1;
  const { w, h } = caixa(cena);
  return { cena, alturaCena: alturaDe(cena), gap: GAP, x: largura - w - PAD, y: PAD, largura: w, altura: h };
}
