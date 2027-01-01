"use client";
// E2 (M-20270101-01): o que a faixa das «Alterações guardadas» precisa saber da tela aberta. A lista (em Segurança dos
// dados) publica quantos itens está mostrando; com ela aberta, a faixa fixa do alto (CloudGate) dá lugar à faixa com a
// contagem, no alto da própria tela e sem cobrir nada (AvisoAlteracoesGuardadas). Nada é guardado: vive só nesta aba.
import { useSyncExternalStore } from "react";

let itensNaTela = 0;
const ouvintes = new Set<() => void>();
const assinar = (ouvinte: () => void) => { ouvintes.add(ouvinte); return () => { ouvintes.delete(ouvinte); }; };

export function publicarItensNaTela(quantos: number) {
  if (quantos === itensNaTela) return;
  itensNaTela = quantos;
  ouvintes.forEach((ouvinte) => ouvinte());
}
// Item 7B: só vê a faixa quem pode decidir (o administrador) e a escolha de perfil, antes de alguém entrar. Quem sabe qual é
// a tela é o app (src/app/page.tsx), que publica só este sim ou não; enquanto ele não diz, a faixa não aparece.
let podeVer = false;
export function publicarQuemVeAviso(pode: boolean) {
  if (pode === podeVer) return;
  podeVer = pode;
  ouvintes.forEach((ouvinte) => ouvinte());
}
export function usePodeVerAviso() {
  return useSyncExternalStore(assinar, () => podeVer, () => false);
}
/** Quantas alterações guardadas a lista está mostrando agora (0 quando a lista não está na tela). */
export function useItensNaTela() {
  return useSyncExternalStore(assinar, () => itensNaTela, () => 0);
}
