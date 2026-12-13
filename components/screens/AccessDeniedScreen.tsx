"use client";

// Tela de acesso administrativo inválido.
export function AccessDeniedScreen() {
  return (
    <section className="access-denied page-enter" role="alert"><p className="eyebrow">Acesso inválido</p><h1>Perfil administrativo não encontrado</h1><p>O papel e o identificador do professor precisam corresponder a um perfil ativo.</p><button className="primary" onClick={() => window.location.assign(window.location.pathname)}>Voltar ao Hall</button></section>
  );
}
