"use client";

import { prescriptionFieldsFromCatalog } from "../../app/exercise-prescription.mjs";
import type { WorkoutTier } from "../../types";
import { ExerciseAutocomplete } from "../workout/ExerciseAutocomplete";
import { ExercisePrescriptionEditor } from "../workout/ExercisePrescriptionEditor";
import { workoutTiers } from "../../lib/seed-data";
import { normalizeExerciseSearch } from "../../lib/utils";
import type { AppController } from "../../app/hooks/use-app-controller";

// Criador/editor de treinos (também usado em ?area=criador-treino).
export function WorkoutCreatorScreen({ ctx }: { ctx: AppController }) {
  const {
    addExerciseToBlock,
    addWorkoutBlock,
    adminExercises,
    closeWorkoutBuilder,
    duplicatingWorkoutName,
    removeBlockExercise,
    removeWorkoutBlock,
    saveGrimoireWorkout,
    savingWorkout,
    setWorkoutDraft,
    updateBlockExercise,
    updateWorkoutBlock,
    workoutCreatorStandalone,
    workoutDraft,
    workoutSaveAttempted,
    workoutSaveNotice,
  } = ctx;
  return (
    <div className={workoutCreatorStandalone ? "workout-creator-page page-enter" : "modal-backdrop"} onClick={workoutCreatorStandalone ? undefined : closeWorkoutBuilder}>
          <section className={workoutCreatorStandalone ? "grimoire-modal workout-creator-content" : "grimoire-modal"} onClick={e => e.stopPropagation()}>
            <button className="modal-close" aria-label="Fechar" onClick={closeWorkoutBuilder}>×</button>
            <div className="grimoire-title"><span aria-hidden="true">📖</span><div><p className="eyebrow">BIBLIOTECA DE TREINOS</p><h2>{workoutDraft.id ? "Editar treino" : duplicatingWorkoutName ? "Duplicar treino" : "Novo treino"}</h2>{duplicatingWorkoutName && <small className="duplicate-workout-source">Baseado em “{duplicatingWorkoutName}” · edite antes de salvar a nova cópia</small>}</div></div>
            <form className="grimoire-form" onSubmit={saveGrimoireWorkout}>
              <div className="grimoire-fields">
                <label>Nome do treino<input value={workoutDraft.name} onChange={e => setWorkoutDraft({...workoutDraft, name:e.target.value})} placeholder="Ex.: Força de Base" /></label>
                <label>Nível do treino<select value={workoutDraft.tier} onChange={e => setWorkoutDraft({...workoutDraft, tier:e.target.value as WorkoutTier})}>{workoutTiers.map(tier => <option value={tier.value} key={tier.value}>{tier.label}</option>)}</select></label>
              </div>
              <div className="block-builder-list">
                {workoutDraft.blocks.map((block,blockIndex) => <section className="block-builder-card" key={block.id}>
                  <header><span>{String(blockIndex+1).padStart(2,"0")}</span><label>Nome do bloco<input value={block.name} onChange={e => updateWorkoutBlock(block.id,{name:e.target.value})} placeholder={`Bloco ${blockIndex+1}`} /></label><label className="rounds-field">Voltas<input type="number" min="1" max="20" value={block.rounds} onChange={e => updateWorkoutBlock(block.id,{rounds:Number(e.target.value)})} /></label>{workoutDraft.blocks.length > 1 && <button type="button" className="remove-button" onClick={() => removeWorkoutBlock(block.id)}>Remover bloco</button>}</header>
                  <div className="builder-exercises">{block.exercises.map((exercise,index) => <div className="builder-exercise-row" key={exercise.id}><span>{index+1}</span><div className="builder-field"><span className="builder-field-label">Exercício</span><ExerciseAutocomplete exercise={exercise} catalog={adminExercises} onNameChange={(value) => { const exact=adminExercises.find(item => normalizeExerciseSearch(item.name) === normalizeExerciseSearch(value)); updateBlockExercise(block.id,exercise.id,exact ? prescriptionFieldsFromCatalog(exact,exercise) : {name:value,catalogExerciseId:undefined}); }} onSelect={(item) => updateBlockExercise(block.id,exercise.id,prescriptionFieldsFromCatalog(item,exercise))} /></div><ExercisePrescriptionEditor exercise={exercise} showValidation={workoutSaveAttempted} onChange={next => updateBlockExercise(block.id,exercise.id,next)} /><button type="button" className="remove-button" onClick={() => removeBlockExercise(block.id,exercise.id)}>Remover</button></div>)}</div>
                  <button type="button" className="add-exercise-button" onClick={() => addExerciseToBlock(block.id)}>+ Adicionar exercício ao bloco</button>
                </section>)}
              </div>
              <button type="button" className="add-block-button" onClick={addWorkoutBlock}>+ Adicionar novo bloco</button>
              {workoutSaveNotice && <p className="history-notice" role="status">{workoutSaveNotice}</p>}
              <div className="form-actions"><button type="button" className="secondary" onClick={closeWorkoutBuilder}>Voltar</button><button className="primary" type="submit" disabled={savingWorkout}>{savingWorkout ? "Salvando…" : workoutDraft.id ? "Salvar alterações" : duplicatingWorkoutName ? "Salvar cópia" : "Adicionar à biblioteca"}</button></div>
            </form>
          </section>
        </div>
  );
}
