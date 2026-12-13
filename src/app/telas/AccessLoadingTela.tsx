"use client";

// Tela 'Validando sessão…' enquanto o acesso administrativo é verificado.
export function AccessLoadingTela() {
  return (
    <section className="access-loading page-enter" aria-live="polite"><p className="eyebrow">Verificando acesso</p><h1>Validando sessão…</h1></section>
  );
}
