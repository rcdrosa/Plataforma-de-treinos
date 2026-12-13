"use client";

import { splitExerciseLoad, validateExerciseLoadNumber } from "../../app/exercise-load.mjs";
import { formatExercisePrescription } from "../../app/exercise-prescription.mjs";
import { EXERCISE_NOTE_MAX_LENGTH, exerciseNoteFor } from "../../app/exercise-notes.mjs";
import { XP_REWARDS } from "../../app/xp-progression.mjs";
import { executionLoadSubmissionAllowed } from "../../app/practitioner-experience-clarity.mjs";
import { WorkoutLoadHistoryStrip } from "../workout/WorkoutLoadHistoryStrip";
import { MoreMenu } from "../shared/MoreMenu";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Treino de hoje: cabeçalho com progresso e o botão do topo (D-08: muda de rótulo, nunca desativa),
// um painel por bloco, uma ação visível por exercício; observação no menu "⋯".
// "Editar exercício" só aparece no acesso assistido do Mestre (o praticante sozinho não vê o botão).
// A carga é salva quando o praticante confirma o formulário (saveExerciseLoad), como antes.
export function PractitionerTrainingTab({ ctx }: { ctx: AppController }) {
  const {
    assistedAccessActive,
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
  } = ctx;
  const total = currentBlocks.length;
  return (
    (<div className="gr-training gr-stack">
            <header className="workout-action-bar" role="region" aria-label="Progresso e finalização do treino">
              <div className="gr-train-title">
                <h1 className="gr-title workout-title">Treino {nextWorkoutLetter} · {currentWorkout.name}</h1>
                {currentWorkoutArchived && <span className="archived-model gr-chip">Modelo arquivado · prescrição existente preservada</span>}
                <div className="gr-train-progress"><span className="gr-bar linear-progress" role="progressbar" aria-label="Progresso dos blocos" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completedBlocks}><i style={{width:`${progress}%`}} /></span><strong>{completedBlocks} de {total} {total === 1 ? "bloco concluído" : "blocos concluídos"}</strong></div>
              </div>
              <button className="primary gr-btn-lg gr-finish" disabled={total === 0} onClick={() => { setHadCoffee(false); setHadTea(false); setShowWorkoutCompletionConfirmation(true); }}>{blockCompletion.kind === "empty" ? "Encerrar ou abandonar" : <>Finalizar treino · +{XP_REWARDS.workout.toLocaleString("pt-BR")} XP</>}</button>
            </header>
            {completionNotice && <p className="history-notice" role="alert">{completionNotice}</p>}
            <div className="workout-block-list gr-stack">
              {currentBlocks.map((block,blockIndex) => {
                const blockDone=doneBlocks.includes(block.id);
                const blockChanges=currentWorkoutChanges.filter(change => change.blockId === block.id);
                return <section className={`workout-block-card gr-panel ${blockDone ? "block-done done" : ""}`} aria-label={`${block.name}: ${blockDone?"bloco concluído":"bloco pendente"}`} key={block.id}>
                <header className="workout-block-header gr-block-head">
                  <h2 className="gr-pt"><span>{nextWorkoutLetter}{blockIndex+1} · {block.name}</span></h2>
                  <span className="gr-mute gr-rounds">{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</span>
                  {blockDone&&<span className="block-complete-status gr-chip ok">✓ Concluído</span>}
                  <button type="button" className={`block-complete-button ${blockDone ? "secondary gr-btn-sm" : "gr-btn gr-btn-ok"}`} aria-pressed={blockDone} onClick={() => setDoneBlocks(blockDone ? doneBlocks.filter(id => id !== block.id) : [...new Set([...doneBlocks,block.id])])}>{blockDone ? "Reabrir bloco" : "✓ Concluir bloco"}</button>
                </header>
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
                  return <div className="block-exercise-row gr-ex" key={exercise.id}>
                    <span className="exercise-order gr-chip" aria-hidden="true">{exerciseIndex+1}</span>
                    <div className="exercise-name"><strong>{exercise.name}</strong><span className="gr-chip on">{formatExercisePrescription(exercise)}</span></div>
                    <div className="load-editor gr-ex-action">{editingLoad === exercise.id ? <form className="load-input" onSubmit={event => { event.preventDefault(); if(canConfirmLoad) saveExerciseLoad(exercise,loadReference,loadHistoryStripId); }}><span className="load-number-field"><input autoFocus type="number" min="0" step="any" value={loadDraft} placeholder="Carga" onChange={e => setLoadDraft(e.target.value)} aria-label={`Carga executada de ${exercise.name}`} /><b>{loadParts.reference || "kg"}</b></span><span className={`load-input-actions ${loadDraft.trim() ? "saving" : "clearing"}`}><button type="submit" disabled={!canConfirmLoad}>{loadDraft.trim() ? "Salvar" : "Limpar nesta execução"}</button><button type="button" className="secondary" onClick={() => { setEditingLoad(null); setLoadDraft(""); }}>Cancelar</button></span>{!loadValidation.valid && loadDraft && <small className="field-error">{loadValidation.message}</small>}</form> : <span className="current-load">{current && <b className="gr-val">{current}</b>}<button type="button" className="secondary gr-btn-sm" ref={node => { loadEditButtons.current[loadHistoryStripId] = node; }} title="Registrar a carga realmente utilizada nesta execução" aria-label={current ? `Editar carga de ${exercise.name}` : `Registrar carga de ${exercise.name}`} onClick={() => { setEditingLoad(exercise.id); setLoadDraft(current ? splitExerciseLoad(current).number : ""); }}>{current ? "Editar" : <><span className="gr-tab-long">Registrar carga</span><span className="gr-tab-short" aria-hidden="true">+ Carga</span></>}</button></span>}
                      {history.length > 0 && <WorkoutLoadHistoryStrip exerciseId={loadHistoryStripId} exerciseName={exercise.name} history={history} />}
                    </div>
                    <MoreMenu label={`Mais ações para ${exercise.name}`}>
                      <button type="button" className="exercise-note-add" onClick={() => openExerciseNote(exerciseNoteKeyValue)}>{savedExerciseNote ? "Editar observação" : "+ Observação"}</button>
                      {savedExerciseNote && <button type="button" className="exercise-note-delete gr-danger" onClick={() => deleteExerciseNote(exerciseNoteKeyValue)}>Apagar observação</button>}
                      {assistedAccessActive && <button type="button" className="exercise-edit-button" onClick={() => openExerciseEditor(block.id,exercise)}>Editar exercício</button>}
                    </MoreMenu>
                    {(editingExerciseNote || savedExerciseNote) && <aside className={`exercise-note ${savedExerciseNote ? "has-note" : ""}`}>
                      {editingExerciseNote ? <>
                        <label htmlFor={`exercise-note-${block.id}-${exercise.id}`}>Observação pessoal</label>
                        <textarea id={`exercise-note-${block.id}-${exercise.id}`} autoFocus maxLength={EXERCISE_NOTE_MAX_LENGTH} rows={3} value={exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote} onChange={event => setExerciseNoteDrafts(current => ({ ...current, [exerciseNoteKeyValue]: event.target.value }))} />
                        <small>{(exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote).length}/{EXERCISE_NOTE_MAX_LENGTH}</small>
                        <span><button type="button" className="primary gr-btn-sm" onClick={() => persistExerciseNote(exerciseNoteKeyValue)}>Salvar</button><button type="button" className="secondary gr-btn-sm" onClick={() => closeExerciseNote(exerciseNoteKeyValue)}>Cancelar</button></span>
                      </> : <><small>Observação pessoal</small><p>{savedExerciseNote}</p></>}
                    </aside>}
                  </div>
                })}</div>
                {blockChanges.length > 0 && <div className="block-change-log" aria-label={`Alterações do bloco ${blockIndex+1}`}>
                  {blockChanges.map(change => <article key={change.id}><span aria-hidden="true">↻</span><div><small>Exercício modificado pelo treinador · {new Date(change.changedAt).toLocaleDateString("pt-BR")}</small><strong>{change.previousName} <b>→</b> {change.replacementName}</strong></div></article>)}
                </div>}
              </section> })}
            </div>

            </div>)
  );
}
