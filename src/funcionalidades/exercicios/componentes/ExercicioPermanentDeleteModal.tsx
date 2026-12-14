"use client";

import type { AppController } from "../../../app/hooks/use-app-controller";

// Janela de confirmação para excluir um exercício definitivamente.
export function ExercicioPermanentDeleteModal({ ctx }: { ctx: AppController }) {
  const {
    deleteExercicioQuarentenado,
    exercicioDeleteConfirmation,
    exercicioReferences,
    pendingExercicioPermanentDelete,
    setExercicioDeleteConfirmation,
    setPendingExercicioPermanentDelete,
  } = ctx;
  if (!(pendingExercicioPermanentDelete)) return null;
  return (
    <div className="modal-backdrop library-exercise-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">Ação irreversível</p><h2>Excluir exercício definitivamente?</h2><p>{exercicioReferences(pendingExercicioPermanentDelete).length?`Bloqueado: este exercício é usado em ${exercicioReferences(pendingExercicioPermanentDelete).join(", ")}.`:"A exclusão só é permitida quando não existe nenhuma referência. Digite excluir para confirmar."}</p>{!exercicioReferences(pendingExercicioPermanentDelete).length&&<label className="confirmation-word">Confirmação<input value={exercicioDeleteConfirmation} onChange={e=>setExercicioDeleteConfirmation(e.target.value)} placeholder="excluir" /></label>}<div className="library-exercise-actions"><button type="button" className="secondary" onClick={()=>setPendingExercicioPermanentDelete(null)}>Cancelar</button><button type="button" className="remove-confirm-button" disabled={exercicioReferences(pendingExercicioPermanentDelete).length>0||exercicioDeleteConfirmation.trim()!=="excluir"} onClick={deleteExercicioQuarentenado}>Excluir definitivamente</button></div></section></div>
  );
}
