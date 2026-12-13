"use client";

import type { AppController } from "../../app/hooks/use-app-controller";

// Janela de confirmação para enviar um treino à quarentena.
export function WorkoutRemovalModal({ ctx }: { ctx: AppController }) {
  const {
    confirmWorkoutArchive,
    pendingWorkoutRemoval,
    setPendingWorkoutRemoval,
    workoutLibrary,
  } = ctx;
  return (
    <>{pendingWorkoutRemoval && (() => { const workout=workoutLibrary.find(item=>item.id===pendingWorkoutRemoval.workoutId); return workout ? <div className="modal-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">{pendingWorkoutRemoval.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "SEGUNDA CONFIRMAÇÃO"}</p><h2>{pendingWorkoutRemoval.step === "initial" ? `Remover ${workout.name}?` : "Enviar treino para a quarentena?"}</h2><p>{pendingWorkoutRemoval.step === "initial" ? "O treino ainda não será alterado. Continue para revisar o destino." : "O modelo sairá da Biblioteca ativa, mas prescrições e históricos existentes serão preservados."}</p><div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setPendingWorkoutRemoval(null)}>Cancelar</button>{pendingWorkoutRemoval.step === "initial" ? <button type="button" className="primary" onClick={() => setPendingWorkoutRemoval({...pendingWorkoutRemoval,step:"final"})}>Continuar</button> : <button type="button" className="remove-confirm-button" onClick={confirmWorkoutArchive}>Confirmar remoção</button>}</div></section></div> : null; })()}</>
  );
}
