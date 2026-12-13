"use client";

import type { AppController } from "../../app/hooks/use-app-controller";

// Janela de confirmação para excluir um exercício definitivamente.
export function ExercisePermanentDeleteModal({ ctx }: { ctx: AppController }) {
  const {
    deleteQuarantinedExercise,
    exerciseDeleteConfirmation,
    exerciseReferences,
    pendingExercisePermanentDelete,
    setExerciseDeleteConfirmation,
    setPendingExercisePermanentDelete,
  } = ctx;
  if (!(pendingExercisePermanentDelete)) return null;
  return (
    <div className="modal-backdrop library-exercise-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">AÇÃO IRREVERSÍVEL</p><h2>Excluir exercício definitivamente?</h2><p>{exerciseReferences(pendingExercisePermanentDelete).length?`Bloqueado: este exercício é usado em ${exerciseReferences(pendingExercisePermanentDelete).join(", ")}.`:"A exclusão só é permitida quando não existe nenhuma referência. Digite excluir para confirmar."}</p>{!exerciseReferences(pendingExercisePermanentDelete).length&&<label className="confirmation-word">Confirmação<input value={exerciseDeleteConfirmation} onChange={e=>setExerciseDeleteConfirmation(e.target.value)} placeholder="excluir" /></label>}<div className="library-exercise-actions"><button type="button" className="secondary" onClick={()=>setPendingExercisePermanentDelete(null)}>Cancelar</button><button type="button" className="remove-confirm-button" disabled={exerciseReferences(pendingExercisePermanentDelete).length>0||exerciseDeleteConfirmation.trim()!=="excluir"} onClick={deleteQuarantinedExercise}>Excluir definitivamente</button></div></section></div>
  );
}
