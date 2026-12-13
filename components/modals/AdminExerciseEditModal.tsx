"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { exerciseLaterality } from "../../app/exercise-prescription.mjs";
import { EXERCISE_INSTRUCTION_LIMIT } from "../../app/exercise-library.mjs";
import type { ExerciseMeasureType } from "../../types";
import { AchievementFamilyChoice } from "../shared/AchievementFamilyChoice";
import type { AppController } from "../../app/hooks/use-app-controller";

// Janela para editar um exercício da Biblioteca de Exercícios.
export function AdminExerciseEditModal({ ctx }: { ctx: AppController }) {
  const {
    editingAdminExercise,
    exerciseFilterOptions,
    saveAdminExerciseEdit,
    setEditingAdminExercise,
  } = ctx;
  if (!(editingAdminExercise)) return null;
  return (
    <div className="modal-backdrop library-exercise-backdrop" onClick={() => setEditingAdminExercise(null)}>
          <section className="library-exercise-modal" role="dialog" aria-modal="true" aria-labelledby="library-exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição" onClick={() => setEditingAdminExercise(null)}>×</button>
            <p className="eyebrow">BIBLIOTECA DE EXERCÍCIOS</p>
            <h2 id="library-exercise-edit-title">Editar exercício</h2>
            <p className="library-exercise-note">A alteração vale para a biblioteca e para as próximas prescrições. Treinos já registrados permanecem como foram executados.</p>
            <form className="library-exercise-form" onSubmit={saveAdminExerciseEdit}>
              <label>Nome do exercício<input autoFocus value={editingAdminExercise.name} onChange={event => setEditingAdminExercise({...editingAdminExercise,name:event.target.value})} /></label>
              <label>Lateralidade<select value={exerciseLaterality(editingAdminExercise)} onChange={e=>setEditingAdminExercise({...editingAdminExercise,laterality:e.target.value as "bilateral"|"unilateral"})}><option value="bilateral">Bilateral</option><option value="unilateral">Unilateral</option></select></label>
              <label>Tipo de medida<select value={editingAdminExercise.measureType||"repetitions"} onChange={e=>setEditingAdminExercise({...editingAdminExercise,measureType:e.target.value as ExerciseMeasureType})}><option value="repetitions">Repetições</option><option value="time">Tempo</option><option value="distance">Distância</option></select></label>
              <details className="exercise-optional-fields" key={editingAdminExercise.id}><summary>Classificação e instrução</summary><div className="exercise-classification-fields">
              {(["equipment","movementPattern","category"] as const).map(type=><label key={type}>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":"Categoria"}<select value={(editingAdminExercise as any)[`${type}Id`]||""} onChange={e=>setEditingAdminExercise({...editingAdminExercise,[`${type}Id`]:e.target.value})}><option value="">Sem classificação</option>{exerciseFilterOptions[type].filter((option:any)=>!option.archived||(editingAdminExercise as any)[`${type}Id`]===option.id).map((option:any)=><option key={option.id} value={option.id}>{option.label}{option.archived?" · ARQUIVADA":""}</option>)}</select></label>)}
              <label className="checkbox-field"><input type="checkbox" checked={editingAdminExercise.isTestData===true} onChange={e=>setEditingAdminExercise({...editingAdminExercise,isTestData:e.target.checked})} />Dado de teste</label>
              <label>Instrução <small>{String(editingAdminExercise.instruction||"").length}/{EXERCISE_INSTRUCTION_LIMIT}</small><textarea maxLength={EXERCISE_INSTRUCTION_LIMIT} value={editingAdminExercise.instruction||""} onChange={e=>setEditingAdminExercise({...editingAdminExercise,instruction:e.target.value})} /></label>
              </div></details>
              <AchievementFamilyChoice key={editingAdminExercise.id} selectedIds={editingAdminExercise.achievementFamilyIds||[]} options={exerciseFilterOptions.achievementFamily} onChange={ids=>setEditingAdminExercise({...editingAdminExercise,achievementFamilyIds:ids})} />
              <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setEditingAdminExercise(null)}>Cancelar</button><button type="submit" className="primary">Salvar alterações</button></div>
            </form>
          </section>
        </div>
  );
}
