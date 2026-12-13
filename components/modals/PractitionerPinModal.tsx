"use client";

import { canManageCadastroAluno } from "../../app/practitioner-registration.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Janela para trocar o PIN de um praticante.
export function AlunoPinModal({ ctx }: { ctx: AppController }) {
  const {
    closeAlunoPinDialog,
    handleAlunoPinDialogKeyDown,
    pinDraft,
    pinEditDialog,
    pinEditErrors,
    pinEditFirstInput,
    pinEditingAluno,
    cadastroAlunoAccess,
    saveAlunoPin,
    setPinDraft,
    setPinEditErrors,
  } = ctx;
  if (!(pinEditingAluno && canManageCadastroAluno(cadastroAlunoAccess))) return null;
  return (
    <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeAlunoPinDialog(); }}>
          <section ref={pinEditDialog} className="practitioner-pin-modal" role="dialog" aria-modal="true" aria-labelledby="pin-edit-title" onKeyDown={handleAlunoPinDialogKeyDown}>
            <button type="button" className="modal-close" aria-label="Fechar edição do PIN" onClick={closeAlunoPinDialog}>×</button>
            <p className="eyebrow">Gestão de perfis</p><h2 id="pin-edit-title">Editar PIN</h2>
            <p>Praticante: <strong>{pinEditingAluno.name}</strong></p>
            <form onSubmit={saveAlunoPin} noValidate>
              <label htmlFor="pin-edit-new">Novo PIN</label><input ref={pinEditFirstInput} id="pin-edit-new" type="password" inputMode="numeric" autoComplete="new-password" value={pinDraft.pin} onChange={event => { setPinDraft({...pinDraft,pin:event.target.value}); setPinEditErrors({}); }} aria-invalid={Boolean(pinEditErrors.pin)} aria-describedby={pinEditErrors.pin ? "pin-edit-new-error" : undefined} />
              {pinEditErrors.pin && <small className="field-error" id="pin-edit-new-error" role="alert">{pinEditErrors.pin}</small>}
              <label htmlFor="pin-edit-confirmation">Confirmar novo PIN</label><input id="pin-edit-confirmation" type="password" inputMode="numeric" autoComplete="new-password" value={pinDraft.confirmation} onChange={event => { setPinDraft({...pinDraft,confirmation:event.target.value}); setPinEditErrors({}); }} aria-invalid={Boolean(pinEditErrors.confirmation)} aria-describedby={pinEditErrors.confirmation ? "pin-edit-confirmation-error" : undefined} />
              {pinEditErrors.confirmation && <small className="field-error" id="pin-edit-confirmation-error" role="alert">{pinEditErrors.confirmation}</small>}
              {pinEditErrors.form && <p className="field-error" role="alert">{pinEditErrors.form}</p>}
              <div className="form-actions"><button type="button" className="secondary" onClick={closeAlunoPinDialog}>Cancelar</button><button type="submit" className="primary">Confirmar</button></div>
            </form>
          </section>
        </div>
  );
}
