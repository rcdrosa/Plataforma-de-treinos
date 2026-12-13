"use client";

import { matchesPermanentDeleteConfirmation } from "../../app/workout-operations.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Janela de confirmação para excluir um treino definitivamente.
export function WorkoutPermanentDeleteModal({ ctx }: { ctx: AppController }) {
  const {
    confirmPermanentWorkoutDelete,
    pendingWorkoutPermanentDelete,
    setPendingWorkoutPermanentDelete,
    setWorkoutDeleteConfirmation,
    workoutDeleteConfirmation,
    workoutQuarantine,
  } = ctx;
  return (
    <>{pendingWorkoutPermanentDelete && (() => { const archived=workoutQuarantine.find(item=>item.workout.id===pendingWorkoutPermanentDelete); return archived ? <div className="modal-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">AÇÃO IRREVERSÍVEL</p><h2>Excluir {archived.workout.name} permanentemente?</h2><p>Somente este modelo será excluído. Prescrições e históricos existentes serão preservados.</p>{archived.essential ? <strong className="archived-model">Este treino é essencial e não pode ser excluído permanentemente.</strong> : <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={workoutDeleteConfirmation} onChange={event=>setWorkoutDeleteConfirmation(event.target.value)} /></label>}<div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => { setPendingWorkoutPermanentDelete(null); setWorkoutDeleteConfirmation(""); }}>Cancelar</button><button type="button" className="remove-confirm-button" disabled={archived.essential || !matchesPermanentDeleteConfirmation(workoutDeleteConfirmation)} onClick={confirmPermanentWorkoutDelete}>Excluir permanentemente</button></div></section></div> : null; })()}</>
  );
}
