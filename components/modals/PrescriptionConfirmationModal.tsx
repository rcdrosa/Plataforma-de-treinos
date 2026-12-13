"use client";

import { prescriptionCountLabel } from "../../app/prescription-confirmation.mjs";
import { closeOnDirectBackdrop } from "../../app/modal-interactions.mjs";
import { normalizeCyclePlan } from "../../lib/normalizers";
import { sequenceLabel } from "../../lib/utils";
import type { AppController } from "../../app/hooks/use-app-controller";

// Janela que confirma a prescrição do ciclo antes de gravar para o praticante.
export function PrescriptionConfirmationModal({ ctx }: { ctx: AppController }) {
  const {
    closePrescriptionConfirmation,
    confirmCyclePrescription,
    cyclePlans,
    pendingPrescriptionConfirmation,
    prescriptionCancelRef,
    prescriptionConfirmationBusy,
    prescriptionConfirmationError,
  } = ctx;
  if (!(pendingPrescriptionConfirmation)) return null;
  return (
    <div className="modal-backdrop prescription-confirmation-backdrop" onMouseDown={event => closeOnDirectBackdrop(event, closePrescriptionConfirmation)}>
          <section className="prescription-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="prescription-confirmation-title">
            <button type="button" className="modal-close" aria-label="Fechar confirmação de prescrição" disabled={prescriptionConfirmationBusy} onClick={closePrescriptionConfirmation}>×</button>
            <p className="eyebrow">Confirmar prescrição</p>
            <h2 id="prescription-confirmation-title">Revisar sequência</h2>
            <p>Você está prestes a prescrever esta sequência para <strong>{pendingPrescriptionConfirmation.studentName}</strong>.</p>
            <p className="prescription-final-line"><strong>{pendingPrescriptionConfirmation.studentName} · {sequenceLabel(pendingPrescriptionConfirmation.workoutIds.length)} · {pendingPrescriptionConfirmation.totalCycles} ciclos · {pendingPrescriptionConfirmation.totalCycles * pendingPrescriptionConfirmation.workoutIds.length} sessões</strong></p>
            {cyclePlans[pendingPrescriptionConfirmation.studentName] && (() => { const previous=normalizeCyclePlan(cyclePlans[pendingPrescriptionConfirmation.studentName]); const total=previous.totalCycles*previous.workoutIds.length; return previous.completed.length < total ? <p className="prescription-replacement-warning" role="alert">Esta prescrição substituirá a sequência ativa. Progresso atual: {previous.completed.length} de {total} sessões. O histórico já realizado permanece preservado.</p> : null; })()}
            <div className="prescription-confirmation-summary"><span><small>Quantidade</small><strong>{prescriptionCountLabel(pendingPrescriptionConfirmation.workoutIds.length)}</strong></span><span><small>Ciclos</small><strong>{pendingPrescriptionConfirmation.totalCycles}</strong></span></div>
            <div className="prescription-confirmation-list" aria-label="Treinos na ordem da prescrição"><small>Nesta ordem</small><ol>{pendingPrescriptionConfirmation.workouts.map((workout,index) => <li key={`${workout.id}-${index}`}><b>{index+1}</b><span>{workout.name}</span></li>)}</ol></div>
            <p className="prescription-confirmation-warning">Confirme se estes são os treinos e a ordem correta.</p>
            {prescriptionConfirmationError && <p className="history-notice" role="alert">{prescriptionConfirmationError}</p>}
            <div className="prescription-confirmation-actions"><button ref={prescriptionCancelRef} type="button" className="secondary" disabled={prescriptionConfirmationBusy} onClick={closePrescriptionConfirmation}>Cancelar</button><button type="button" className="primary" disabled={prescriptionConfirmationBusy} onClick={confirmCyclePrescription}>{prescriptionConfirmationBusy ? "Prescrevendo…" : "Confirmar prescrição"}</button></div>
          </section>
        </div>
  );
}
