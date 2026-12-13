"use client";

import { matchesPermanentDeleteConfirmation } from "../../app/workout-operations.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Janela de confirmação para excluir um treino definitivamente.
export function TreinoPermanentDeleteModal({ ctx }: { ctx: AppController }) {
  const {
    confirmPermanentTreinoDelete,
    pendingTreinoPermanentDelete,
    setPendingTreinoPermanentDelete,
    setTreinoDeleteConfirmation,
    treinoDeleteConfirmation,
    quarentenaTreinos,
  } = ctx;
  return (
    <>{pendingTreinoPermanentDelete && (() => { const archived=quarentenaTreinos.find(item=>item.workout.id===pendingTreinoPermanentDelete); return archived ? <div className="modal-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">Ação irreversível</p><h2>Excluir {archived.workout.name} permanentemente?</h2><p>Somente este modelo será excluído. Prescrições e históricos existentes serão preservados.</p>{archived.essential ? <strong className="archived-model">Este treino é essencial e não pode ser excluído permanentemente.</strong> : <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={treinoDeleteConfirmation} onChange={event=>setTreinoDeleteConfirmation(event.target.value)} /></label>}<div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => { setPendingTreinoPermanentDelete(null); setTreinoDeleteConfirmation(""); }}>Cancelar</button><button type="button" className="remove-confirm-button" disabled={archived.essential || !matchesPermanentDeleteConfirmation(treinoDeleteConfirmation)} onClick={confirmPermanentTreinoDelete}>Excluir permanentemente</button></div></section></div> : null; })()}</>
  );
}
