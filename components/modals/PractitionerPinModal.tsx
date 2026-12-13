"use client";

import { canManagePractitionerRegistration } from "../../app/practitioner-registration.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Janela para trocar o PIN de um praticante.
export function PractitionerPinModal({ ctx }: { ctx: AppController }) {
  const {
    closePractitionerPinDialog,
    handlePractitionerPinDialogKeyDown,
    pinDraft,
    pinEditDialog,
    pinEditErrors,
    pinEditFirstInput,
    pinEditingPractitioner,
    practitionerRegistrationAccess,
    savePractitionerPin,
    setPinDraft,
    setPinEditErrors,
  } = ctx;
  if (!(pinEditingPractitioner && canManagePractitionerRegistration(practitionerRegistrationAccess))) return null;
  return (
    <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closePractitionerPinDialog(); }}>
          <section ref={pinEditDialog} className="practitioner-pin-modal" role="dialog" aria-modal="true" aria-labelledby="pin-edit-title" onKeyDown={handlePractitionerPinDialogKeyDown}>
            <button type="button" className="modal-close" aria-label="Fechar edição do PIN" onClick={closePractitionerPinDialog}>×</button>
            <p className="eyebrow">GESTÃO DE PERFIS</p><h2 id="pin-edit-title">Editar PIN</h2>
            <p>Praticante: <strong>{pinEditingPractitioner.name}</strong></p>
            <form onSubmit={savePractitionerPin} noValidate>
              <label htmlFor="pin-edit-new">NOVO PIN</label><input ref={pinEditFirstInput} id="pin-edit-new" type="password" inputMode="numeric" autoComplete="new-password" value={pinDraft.pin} onChange={event => { setPinDraft({...pinDraft,pin:event.target.value}); setPinEditErrors({}); }} aria-invalid={Boolean(pinEditErrors.pin)} aria-describedby={pinEditErrors.pin ? "pin-edit-new-error" : undefined} />
              {pinEditErrors.pin && <small className="field-error" id="pin-edit-new-error" role="alert">{pinEditErrors.pin}</small>}
              <label htmlFor="pin-edit-confirmation">CONFIRMAR NOVO PIN</label><input id="pin-edit-confirmation" type="password" inputMode="numeric" autoComplete="new-password" value={pinDraft.confirmation} onChange={event => { setPinDraft({...pinDraft,confirmation:event.target.value}); setPinEditErrors({}); }} aria-invalid={Boolean(pinEditErrors.confirmation)} aria-describedby={pinEditErrors.confirmation ? "pin-edit-confirmation-error" : undefined} />
              {pinEditErrors.confirmation && <small className="field-error" id="pin-edit-confirmation-error" role="alert">{pinEditErrors.confirmation}</small>}
              {pinEditErrors.form && <p className="field-error" role="alert">{pinEditErrors.form}</p>}
              <div className="form-actions"><button type="button" className="secondary" onClick={closePractitionerPinDialog}>CANCELAR</button><button type="submit" className="primary">CONFIRMAR</button></div>
            </form>
          </section>
        </div>
  );
}
