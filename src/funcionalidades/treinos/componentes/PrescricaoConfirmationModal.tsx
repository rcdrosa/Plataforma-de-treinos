"use client";

import { prescricaoCountLabel } from "../confirmacao-prescricao.mjs";
import { contar } from "../../../compartilhado/utilitarios/plural.mjs";
import { closeOnDirectBackdrop } from "../../../compartilhado/ui/interacoes-modal.mjs";
import { normalizePlanoCiclo } from "../../../compartilhado/utilitarios/normalizadores";
import { sequenciaLabel } from "../../../compartilhado/utilitarios/utilitarios";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Janela que confirma a prescrição do ciclo antes de gravar para o praticante.
export function PrescricaoConfirmationModal({ ctx }: { ctx: AppController }) {
  const {
    closePrescricaoConfirmation,
    confirmPrescricaoCiclo,
    planosCiclo,
    pendingPrescricaoConfirmation,
    prescricaoCancelRef,
    prescricaoConfirmationBusy,
    prescricaoConfirmationError,
  } = ctx;
  if (!(pendingPrescricaoConfirmation)) return null;
  return (
    <div className="modal-backdrop prescription-confirmation-backdrop" onMouseDown={event => closeOnDirectBackdrop(event, closePrescricaoConfirmation)}>
          <section className="prescription-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="prescription-confirmation-title">
            <button type="button" className="modal-close" aria-label="Fechar confirmação de prescrição" disabled={prescricaoConfirmationBusy} onClick={closePrescricaoConfirmation}>×</button>
            <p className="eyebrow">Confirmar prescrição</p>
            <h2 id="prescription-confirmation-title">Revisar sequência</h2>
            <p>Você está prestes a prescrever esta sequência para <strong>{pendingPrescricaoConfirmation.studentName}</strong>.</p>
            <p className="prescription-final-line"><strong>{pendingPrescricaoConfirmation.studentName} · {sequenciaLabel(pendingPrescricaoConfirmation.workoutIds.length)} · {contar(pendingPrescricaoConfirmation.totalCycles, "ciclo", "ciclos")} · {contar(pendingPrescricaoConfirmation.totalCycles * pendingPrescricaoConfirmation.workoutIds.length, "sessão", "sessões")}</strong></p>
            {Object.hasOwn(planosCiclo, pendingPrescricaoConfirmation.studentId) && planosCiclo[pendingPrescricaoConfirmation.studentId] && (() => { const previous=normalizePlanoCiclo(planosCiclo[pendingPrescricaoConfirmation.studentId]); const total=previous.totalCycles*previous.workoutIds.length; return previous.completed.length < total ? <p className="prescription-replacement-warning" role="alert">Esta prescrição substituirá a sequência ativa. Progresso atual: {previous.completed.length} de {total} sessões. O histórico já realizado permanece preservado.</p> : null; })()}
            <div className="prescription-confirmation-summary"><span><small>Quantidade</small><strong>{prescricaoCountLabel(pendingPrescricaoConfirmation.workoutIds.length)}</strong></span><span><small>Ciclos</small><strong>{pendingPrescricaoConfirmation.totalCycles}</strong></span></div>
            <div className="prescription-confirmation-list" aria-label="Treinos na ordem da prescrição"><small>Nesta ordem</small><ol>{pendingPrescricaoConfirmation.workouts.map((workout,index) => <li key={`${workout.id}-${index}`}><b>{index+1}</b><span>{workout.name}</span></li>)}</ol></div>
            <p className="prescription-confirmation-warning">Confirme se estes são os treinos e a ordem correta.</p>
            {prescricaoConfirmationError && <p className="history-notice" role="alert">{prescricaoConfirmationError}</p>}
            <div className="prescription-confirmation-actions"><button ref={prescricaoCancelRef} type="button" className="secondary" disabled={prescricaoConfirmationBusy} onClick={closePrescricaoConfirmation}>Cancelar</button><button type="button" className="primary" disabled={prescricaoConfirmationBusy} onClick={confirmPrescricaoCiclo}>{prescricaoConfirmationBusy ? "Prescrevendo…" : "Confirmar prescrição"}</button></div>
          </section>
        </div>
  );
}
