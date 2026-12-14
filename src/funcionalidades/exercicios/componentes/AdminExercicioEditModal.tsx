"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { lateralidadeExercicio } from "../../treinos/prescricao-exercicio.mjs";
import { EXERCICIO_INSTRUCTION_LIMIT } from "../biblioteca-exercicios.mjs";
import type { ExercicioMeasureType } from "../../../compartilhado/tipos";
import { FamiliaConquistaChoice } from "../../gamificacao/componentes/FamiliaConquistaChoice";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Janela para editar um exercício da Biblioteca de Exercícios.
export function AdminExercicioEditModal({ ctx }: { ctx: AppController }) {
  const {
    editingAdminExercicio,
    exercicioFilterOptions,
    saveAdminExercicioEdit,
    setEditingAdminExercicio,
  } = ctx;
  if (!(editingAdminExercicio)) return null;
  return (
    <div className="modal-backdrop library-exercise-backdrop" onClick={() => setEditingAdminExercicio(null)}>
          <section className="library-exercise-modal" role="dialog" aria-modal="true" aria-labelledby="library-exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição" onClick={() => setEditingAdminExercicio(null)}>×</button>
            <p className="eyebrow">Biblioteca de exercícios</p>
            <h2 id="library-exercise-edit-title">Editar exercício</h2>
            <p className="library-exercise-note">A alteração vale para a biblioteca e para as próximas prescrições. Treinos já registrados permanecem como foram executados.</p>
            <form className="library-exercise-form" onSubmit={saveAdminExercicioEdit}>
              <label>Nome do exercício<input autoFocus value={editingAdminExercicio.name} onChange={event => setEditingAdminExercicio({...editingAdminExercicio,name:event.target.value})} /></label>
              <label>Lateralidade<select value={lateralidadeExercicio(editingAdminExercicio)} onChange={e=>setEditingAdminExercicio({...editingAdminExercicio,laterality:e.target.value as "bilateral"|"unilateral"})}><option value="bilateral">Bilateral</option><option value="unilateral">Unilateral</option></select></label>
              <label>Tipo de medida<select value={editingAdminExercicio.measureType||"repetitions"} onChange={e=>setEditingAdminExercicio({...editingAdminExercicio,measureType:e.target.value as ExercicioMeasureType})}><option value="repetitions">Repetições</option><option value="time">Tempo</option><option value="distance">Distância</option></select></label>
              <details className="exercise-optional-fields" key={editingAdminExercicio.id}><summary>Classificação e instrução</summary><div className="exercise-classification-fields">
              {(["equipment","movementPattern","category"] as const).map(type=><label key={type}>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":"Categoria"}<select value={(editingAdminExercicio as any)[`${type}Id`]||""} onChange={e=>setEditingAdminExercicio({...editingAdminExercicio,[`${type}Id`]:e.target.value})}><option value="">Sem classificação</option>{exercicioFilterOptions[type].filter((option:any)=>!option.archived||(editingAdminExercicio as any)[`${type}Id`]===option.id).map((option:any)=><option key={option.id} value={option.id}>{option.label}{option.archived?" · ARQUIVADA":""}</option>)}</select></label>)}
              <label className="checkbox-field"><input type="checkbox" checked={editingAdminExercicio.isTestData===true} onChange={e=>setEditingAdminExercicio({...editingAdminExercicio,isTestData:e.target.checked})} />Dado de teste</label>
              <label>Instrução <small>{String(editingAdminExercicio.instruction||"").length}/{EXERCICIO_INSTRUCTION_LIMIT}</small><textarea maxLength={EXERCICIO_INSTRUCTION_LIMIT} value={editingAdminExercicio.instruction||""} onChange={e=>setEditingAdminExercicio({...editingAdminExercicio,instruction:e.target.value})} /></label>
              </div></details>
              <FamiliaConquistaChoice key={editingAdminExercicio.id} selectedIds={editingAdminExercicio.achievementFamilyIds||[]} options={exercicioFilterOptions.achievementFamily} onChange={ids=>setEditingAdminExercicio({...editingAdminExercicio,achievementFamilyIds:ids})} />
              <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setEditingAdminExercicio(null)}>Cancelar</button><button type="submit" className="primary">Salvar alterações</button></div>
            </form>
          </section>
        </div>
  );
}
