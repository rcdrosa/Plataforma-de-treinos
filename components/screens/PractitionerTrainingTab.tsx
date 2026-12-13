"use client";

import { splitExerciseLoad, validateExerciseLoadNumber } from "../../app/exercise-load.mjs";
import { formatExercisePrescription } from "../../app/exercise-prescription.mjs";
import { EXERCISE_NOTE_MAX_LENGTH, exerciseNoteFor } from "../../app/exercise-notes.mjs";
import { XP_REWARDS } from "../../app/xp-progression.mjs";
import { executionLoadSubmissionAllowed } from "../../app/practitioner-experience-clarity.mjs";
import { WorkoutLoadHistoryStrip } from "../workout/WorkoutLoadHistoryStrip";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Treino de hoje: blocos, exercícios, cargas, observações e finalização.
export function PractitionerTrainingTab({ ctx }: { ctx: AppController }) {
  const {
    blockCompletion,
    closeExerciseNote,
    completedBlocks,
    completionNotice,
    currentBlocks,
    currentWorkout,
    currentWorkoutArchived,
    currentWorkoutChanges,
    deleteExerciseNote,
    doneBlocks,
    editingExerciseNotes,
    editingLoad,
    exerciseNoteDrafts,
    exerciseNotes,
    loadDraft,
    loadEditButtons,
    loadHistoryForExercise,
    nextWorkoutLetter,
    noteKeyFor,
    openExerciseEditor,
    openExerciseNote,
    persistExerciseNote,
    preferredExerciseLoad,
    progress,
    saveExerciseLoad,
    setDoneBlocks,
    setEditingLoad,
    setExerciseNoteDrafts,
    setHadCoffee,
    setHadTea,
    setLoadDraft,
    setShowWorkoutCompletionConfirmation,
    studentSequence,
  } = ctx;
  return (
    (<>
            <div className="quest-heading">
              <div><p className="eyebrow">TREINO DO DIA · SEQUÊNCIA {studentSequence}</p><h1>Treino {nextWorkoutLetter} · {currentWorkout.name}</h1><p>Conclua cada bloco depois de executar todas as voltas.</p>{currentWorkoutArchived && <strong className="archived-model">MODELO ARQUIVADO · prescrição existente preservada</strong>}</div>
              <div className="progress-ring" role="progressbar" aria-label={`${completedBlocks} de ${currentBlocks.length} blocos concluídos`} aria-valuemin={0} aria-valuemax={currentBlocks.length} aria-valuenow={completedBlocks} style={{"--progress": `${progress * 3.6}deg`} as React.CSSProperties}><span>{progress}%</span></div>
            </div>
            {completionNotice && <p className="history-notice" role="alert">{completionNotice}</p>}
            <div className="workout-action-bar" role="region" aria-label="Progresso e finalização do treino"><div><strong>{completedBlocks} de {currentBlocks.length} blocos concluídos</strong><span className="linear-progress" role="progressbar" aria-label="Progresso dos blocos" aria-valuemin={0} aria-valuemax={currentBlocks.length} aria-valuenow={completedBlocks}><i style={{width:`${progress}%`}} /></span></div><button className="primary" disabled={currentBlocks.length === 0} onClick={() => { setHadCoffee(false); setHadTea(false); setShowWorkoutCompletionConfirmation(true); }}>{blockCompletion.kind === "empty" ? "Encerrar ou abandonar" : <>Finalizar treino <b>+{XP_REWARDS.workout.toLocaleString("pt-BR")} XP</b></>}</button></div>
            <div className="workout-block-list">
              {currentBlocks.map((block,blockIndex) => {
                const blockDone=doneBlocks.includes(block.id);
                const blockChanges=currentWorkoutChanges.filter(change => change.blockId === block.id);
                return <section className={`workout-block-card ${blockDone ? "block-done" : ""}`} aria-label={`${block.name}: ${blockDone?"bloco concluído":"bloco pendente"}`} key={block.id}>
                <header className="workout-block-header"><span className="block-code">{nextWorkoutLetter}{blockIndex+1}</span><div><small>BLOCO {blockIndex+1}</small><h3>{block.name}</h3><p>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</p>{blockDone&&<strong className="block-complete-status">Bloco concluído</strong>}</div><button type="button" className="block-complete-button" aria-pressed={blockDone} onClick={() => setDoneBlocks(blockDone ? doneBlocks.filter(id => id !== block.id) : [...new Set([...doneBlocks,block.id])])}>{blockDone ? "✓ Bloco concluído" : "Concluir bloco"}</button></header>
                <div className="block-exercises">{block.exercises.map((exercise,exerciseIndex) => {
                  const history=loadHistoryForExercise(exercise);
                  const loadHistoryStripId=`${block.id}:${exercise.id}`;
                  const current=preferredExerciseLoad(exercise);
                  const loadReference=current;
                  const loadParts=splitExerciseLoad(current || "0 kg");
                  const loadValidation=validateExerciseLoadNumber(loadDraft);
                  const canConfirmLoad=executionLoadSubmissionAllowed(loadDraft,loadValidation);
                  const exerciseNoteKeyValue=noteKeyFor(block.id,exercise.id);
                  const savedExerciseNote=exerciseNoteFor(exerciseNotes,exerciseNoteKeyValue);
                  const editingExerciseNote=editingExerciseNotes.includes(exerciseNoteKeyValue);
                  return <div className="block-exercise-row" key={exercise.id}>
                    <span className="exercise-order">{exerciseIndex+1}</span>
                    <div className="exercise-name"><strong>{exercise.name}</strong><small>{formatExercisePrescription(exercise)}</small><button type="button" className="exercise-edit-button" onClick={() => openExerciseEditor(block.id,exercise)}>Editar exercício</button></div>
                    <span className="load-editor">{editingLoad === exercise.id ? <form className="load-input" onSubmit={event => { event.preventDefault(); if(canConfirmLoad) saveExerciseLoad(exercise,loadReference,loadHistoryStripId); }}><span className="load-number-field"><input autoFocus type="number" min="0" step="any" value={loadDraft} placeholder="Registrar carga" onChange={e => setLoadDraft(e.target.value)} aria-label={`Carga executada de ${exercise.name}`} /><b>{loadParts.reference || "kg"}</b></span>{!loadValidation.valid && loadDraft && <small className="field-error">{loadValidation.message}</small>}<span className="load-input-actions"><button type="button" className="secondary" onClick={() => { setEditingLoad(null); setLoadDraft(""); }}>Cancelar</button><button type="submit" disabled={!canConfirmLoad}>{loadDraft.trim() ? "Registrar para esta execução" : "Limpar nesta execução"}</button></span></form> : <span className="current-load"><small>CARGA EXECUTADA</small><b>{current || "Sem registro"}</b><button ref={node => { loadEditButtons.current[loadHistoryStripId] = node; }} title="Registrar a carga realmente utilizada nesta execução" onClick={() => { setEditingLoad(exercise.id); setLoadDraft(current ? splitExerciseLoad(current).number : ""); }}>{current ? "Alterar carga" : "Registrar carga"}</button></span>}
                      {history.length > 0 && <WorkoutLoadHistoryStrip exerciseId={loadHistoryStripId} exerciseName={exercise.name} history={history} />}
                    </span>
                    <aside className={`exercise-note ${savedExerciseNote ? "has-note" : ""}`}>
                      {editingExerciseNote ? <>
                        <label htmlFor={`exercise-note-${block.id}-${exercise.id}`}>Observação pessoal</label>
                        <textarea id={`exercise-note-${block.id}-${exercise.id}`} autoFocus maxLength={EXERCISE_NOTE_MAX_LENGTH} rows={3} value={exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote} onChange={event => setExerciseNoteDrafts(current => ({ ...current, [exerciseNoteKeyValue]: event.target.value }))} />
                        <small>{(exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote).length}/{EXERCISE_NOTE_MAX_LENGTH}</small>
                        <span><button type="button" className="secondary" onClick={() => closeExerciseNote(exerciseNoteKeyValue)}>Cancelar</button><button type="button" onClick={() => persistExerciseNote(exerciseNoteKeyValue)}>Salvar</button></span>
                      </> : savedExerciseNote ? <>
                        <small>OBSERVAÇÃO PESSOAL</small><p>{savedExerciseNote}</p><span><button type="button" className="secondary" onClick={() => openExerciseNote(exerciseNoteKeyValue)}>Editar</button><button type="button" className="exercise-note-delete" onClick={() => deleteExerciseNote(exerciseNoteKeyValue)}>Apagar</button></span>
                      </> : <button type="button" className="exercise-note-add" onClick={() => openExerciseNote(exerciseNoteKeyValue)}>+ Observação</button>}
                    </aside>
                  </div>
                })}</div>
                {blockChanges.length > 0 && <div className="block-change-log" aria-label={`Alterações do bloco ${blockIndex+1}`}>
                  {blockChanges.map(change => <article key={change.id}><span aria-hidden="true">↻</span><div><small>EXERCÍCIO MODIFICADO PELO TREINADOR · {new Date(change.changedAt).toLocaleDateString("pt-BR")}</small><strong>{change.previousName} <b>→</b> {change.replacementName}</strong></div></article>)}
                </div>}
              </section> })}
            </div>

            </>)
  );
}
