"use client";

import type { AppController } from "../../app/hooks/use-app-controller";

// Janela "Finalizar treino": confirma a conclusão e pergunta sobre café e chá antes de registrar.
export function WorkoutCompletionConfirmationModal({ ctx }: { ctx: AppController }) {
  const {
    abandonWorkout,
    blockCompletion,
    completeWorkout,
    completedBlocks,
    completedWorkoutSessions,
    currentBlocks,
    currentWorkoutSession,
    hadCoffee,
    hadTea,
    screen,
    setHadCoffee,
    setHadTea,
    setShowWorkoutCompletionConfirmation,
    showWorkoutCompletionConfirmation,
    workoutCompletionSubmitting,
  } = ctx;
  if (!(showWorkoutCompletionConfirmation && screen === "workout")) return null;
  return (
    <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !workoutCompletionSubmitting && !completedWorkoutSessions.current.has(currentWorkoutSession.executionId)) setShowWorkoutCompletionConfirmation(false); }}>
        <section className="library-exercise-modal library-exercise-confirm workout-completion-confirmation" role="dialog" aria-modal="true" aria-labelledby="workout-completion-title" onKeyDown={event => { if (event.key === "Escape" && !workoutCompletionSubmitting && !completedWorkoutSessions.current.has(currentWorkoutSession.executionId)) setShowWorkoutCompletionConfirmation(false); }}>
          {blockCompletion.kind === "empty" ? <>
            <h2 id="workout-completion-title">Nenhum bloco concluído</h2>
            <p>Este treino não pode ser concluído sem ao menos um bloco. Volte à execução ou abandone somente esta sessão.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" autoFocus onClick={() => setShowWorkoutCompletionConfirmation(false)}>Voltar ao treino</button><button type="button" className="remove-confirm-button" onClick={() => { if (window.confirm("Abandonar esta sessão sem registrar treino, XP ou frequência?")) abandonWorkout(); }}>Abandonar treino</button></div>
          </> : <>
            <h2 id="workout-completion-title">{blockCompletion.kind === "partial" ? "Encerrar treino parcial?" : "Concluir treino?"}</h2>
            {blockCompletion.kind === "partial" && <div className="partial-completion-review"><strong>{completedBlocks} de {currentBlocks.length} blocos concluídos</strong><dl><dt>Concluídos</dt><dd>{blockCompletion.completedBlocks.map(block => block.name).join(", ")}</dd><dt>Não concluídos</dt><dd>{blockCompletion.incompleteBlocks.map(block => block.name).join(", ")}</dd></dl><p>Somente os blocos concluídos contarão para métricas, cargas e conquistas de família. O treino continuará contando para 900 XP, frequência e avanço da prescrição.</p></div>}
            <p>Registro opcional. Marque o que acompanhou este treino.</p>
            <label className="workout-beverage-option"><input type="checkbox" checked={hadCoffee} disabled={workoutCompletionSubmitting} onChange={event => setHadCoffee(event.target.checked)} /> Tomei caf&eacute;</label>
            <label className="workout-beverage-option"><input type="checkbox" checked={hadTea} disabled={workoutCompletionSubmitting} onChange={event => setHadTea(event.target.checked)} /> Tomei ch&aacute;</label>
            <div className="library-exercise-actions"><button type="button" className="secondary" autoFocus={blockCompletion.kind === "partial"} disabled={workoutCompletionSubmitting} onClick={() => setShowWorkoutCompletionConfirmation(false)}>{blockCompletion.kind === "partial" ? "Voltar ao treino" : "Cancelar"}</button><button type="button" className="primary" autoFocus={blockCompletion.kind === "complete"} disabled={workoutCompletionSubmitting} onClick={() => void completeWorkout()}>{blockCompletion.kind === "partial" ? "Encerrar treino mesmo assim" : "Confirmar conclusão"}</button></div>
          </>}
        </section>
      </div>
  );
}
