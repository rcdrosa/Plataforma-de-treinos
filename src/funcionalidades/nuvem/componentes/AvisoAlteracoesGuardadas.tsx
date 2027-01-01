"use client";
// E2 (M-20270101-01): no alto de Segurança dos dados, quantas alterações guardadas esperam uma decisão. Fica no lugar da
// faixa fixa (a mesma classe, mas dentro da página): não cobre o título. Sem itens na lista, nada aparece.
import { useItensNaTela } from "../aviso-guardadas";

export function AvisoAlteracoesGuardadas() {
  const itens = useItensNaTela();
  if (!itens) return null;
  return <p className="restoration-gate-message" role="status" style={{ position: "static", transform: "none" }}>{itens === 1 ? "Há 1 alteração esperando sua decisão abaixo." : `Há ${itens} alterações esperando sua decisão abaixo.`}</p>;
}
