"use client";

import type { AppController } from "../hooks/use-app-controller";

// C3: na primeira entrada o professor administrador troca o PIN inicial 0000 (4 números + confirmação; 0000 recusado).
// As regras ficam em src/funcionalidades/alunos/conferencia-pin.mjs (validarNovoPinAdministrador / gravarPinAdministrador).
export function TrocaPinAdministrador({ ctx }: { ctx: AppController }) {
  const {
    trocaPinAdministradorAberta,
    trocaPinRascunho,
    setTrocaPinRascunho,
    trocaPinErro,
    setTrocaPinErro,
    salvarTrocaPinAdministrador,
    cancelarTrocaPinAdministrador,
  } = ctx;
  if (!trocaPinAdministradorAberta) return null;
  const erroPin = trocaPinErro?.campo === "pin" ? trocaPinErro.erro : "";
  const erroConfirmacao = trocaPinErro?.campo === "confirmacao" ? trocaPinErro.erro : "";
  const somenteNumeros = (valor: string) => valor.replace(/\D/g, "").slice(0, 4);
  return (
    <div className="modal-backdrop">
      <section className="practitioner-pin-modal" role="dialog" aria-modal="true" aria-labelledby="troca-pin-admin-titulo" onKeyDown={event => { if (event.key === "Escape") cancelarTrocaPinAdministrador(); }}>
        <p className="eyebrow">Primeira entrada</p>
        <h2 id="troca-pin-admin-titulo">Crie o PIN do professor administrador</h2>
        <p>O PIN inicial 0000 precisa ser trocado antes de entrar.</p>
        <form onSubmit={salvarTrocaPinAdministrador} noValidate>
          <label htmlFor="troca-pin-admin-novo">Novo PIN</label>
          <input id="troca-pin-admin-novo" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} autoFocus value={trocaPinRascunho.pin} onChange={event => { const pin = somenteNumeros(event.target.value); setTrocaPinRascunho(atual => ({ ...atual, pin })); setTrocaPinErro(null); }} aria-invalid={Boolean(erroPin)} aria-describedby={erroPin ? "troca-pin-admin-novo-erro" : undefined} />
          {erroPin && <small className="field-error" id="troca-pin-admin-novo-erro" role="alert">{erroPin}</small>}
          <label htmlFor="troca-pin-admin-confirmacao">Confirmar novo PIN</label>
          <input id="troca-pin-admin-confirmacao" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={trocaPinRascunho.confirmacao} onChange={event => { const confirmacao = somenteNumeros(event.target.value); setTrocaPinRascunho(atual => ({ ...atual, confirmacao })); setTrocaPinErro(null); }} aria-invalid={Boolean(erroConfirmacao)} aria-describedby={erroConfirmacao ? "troca-pin-admin-confirmacao-erro" : undefined} />
          {erroConfirmacao && <small className="field-error" id="troca-pin-admin-confirmacao-erro" role="alert">{erroConfirmacao}</small>}
          <div className="form-actions"><button type="button" className="secondary" onClick={cancelarTrocaPinAdministrador}>Cancelar</button><button type="submit" className="primary">Salvar PIN</button></div>
        </form>
      </section>
    </div>
  );
}
