"use client";

import type { AppController } from "../../app/hooks/use-app-controller";

// Aviso "alterações não salvas" ao sair do criador de treino.
export function WorkoutCreatorExitModal({ ctx }: { ctx: AppController }) {
  const {
    finishClosingWorkoutBuilder,
    setWorkoutCreatorExitConfirmation,
    setWorkoutDraftInitial,
    workoutCreatorExitConfirmation,
    workoutDraft,
  } = ctx;
  if (!(workoutCreatorExitConfirmation)) return null;
  return (
    <div className="modal-backdrop">
          <section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true" aria-labelledby="discard-workout-title">
            <h2 id="discard-workout-title">Descartar alterações não salvas?</h2>
            <p>O treino ainda não foi salvo. Cancelar mantém todos os dados preenchidos.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setWorkoutCreatorExitConfirmation(false)}>Cancelar</button><button type="button" className="remove-confirm-button" onClick={() => { setWorkoutDraftInitial(JSON.stringify(workoutDraft)); finishClosingWorkoutBuilder(); }}>Descartar e sair</button></div>
          </section>
        </div>
  );
}
