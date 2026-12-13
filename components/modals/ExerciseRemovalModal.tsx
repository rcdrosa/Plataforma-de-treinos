"use client";

import type { AppController } from "../../app/hooks/use-app-controller";

// Janela de confirmação para enviar um exercício à quarentena.
export function ExerciseRemovalModal({ ctx }: { ctx: AppController }) {
  const {
    confirmExerciseRemoval,
    pendingExerciseRemoval,
    setPendingExerciseRemoval,
  } = ctx;
  if (!(pendingExerciseRemoval)) return null;
  return (
    <div className="modal-backdrop library-exercise-backdrop" onClick={() => setPendingExerciseRemoval(null)}>
          <section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true" aria-labelledby="library-exercise-remove-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação" onClick={() => setPendingExerciseRemoval(null)}>×</button>
            <div className="library-confirm-icon" aria-hidden="true">!</div>
            <p className="eyebrow">CONFIRMAÇÃO NECESSÁRIA</p>
            <h2 id="library-exercise-remove-title">Enviar para a quarentena?</h2>
            <p><strong>{pendingExerciseRemoval.name}</strong> deixará de aparecer para novas montagens. ID, dados, cargas, treinos e históricos existentes serão preservados.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setPendingExerciseRemoval(null)}>Cancelar</button><button type="button" className="remove-confirm-button" onClick={confirmExerciseRemoval}>Enviar para a quarentena</button></div>
          </section>
        </div>
  );
}
