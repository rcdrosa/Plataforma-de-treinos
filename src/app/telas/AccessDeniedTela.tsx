"use client";

import { baseDoSite, escreverRota } from "../rotas.mjs";

// Tela de acesso administrativo inválido. "Voltar" leva à seleção de perfil (com as rotas por caminho,
// voltar ao caminho atual prenderia nesta mesma tela).
export function AccessDeniedTela() {
  return (
    <section className="access-denied page-enter" role="alert"><p className="eyebrow">Acesso inválido</p><h1>Perfil administrativo não encontrado</h1><p>O papel e o identificador do professor precisam corresponder a um perfil ativo.</p><button className="primary" onClick={() => window.location.assign(escreverRota({}, baseDoSite()))}>Voltar ao Hall</button></section>
  );
}
