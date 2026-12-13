"use client";

import { formatExercisePrescription, validateExercisePrescription } from "../../app/exercise-prescription.mjs";
import { ExerciseAutocomplete } from "../workout/ExerciseAutocomplete";
import { ExercisePrescriptionEditor } from "../workout/ExercisePrescriptionEditor";
import { normalizeExerciseSearch } from "../../lib/utils";
import type { AppController } from "../../app/hooks/use-app-controller";

// Janela para ajustar a prescrição de um exercício dentro do treino (séries, repetições, carga).
export function ExerciseEditModal({ ctx }: { ctx: AppController }) {
  const {
    adminExercises,
    confirmExerciseReplacement,
    exerciseEdit,
    exerciseMasterPin,
    exerciseMasterPinError,
    selectExerciseReplacement,
    setExerciseEdit,
    setExerciseMasterPin,
    setExerciseMasterPinError,
    student,
    updateExerciseEditName,
    verifyExerciseMasterPin,
  } = ctx;
  if (!(exerciseEdit)) return null;
  return (
    <div className="modal-backdrop exercise-edit-backdrop" onClick={() => setExerciseEdit(null)}>
          <section className="exercise-edit-modal" role="dialog" aria-modal="true" aria-labelledby="exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição de exercício" onClick={() => setExerciseEdit(null)}>×</button>
            {exerciseEdit.step === "first-confirmation" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">↻</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 1ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Editar exercício?</h2></div></div>
              <div className="exercise-current-card"><small>EXERCÍCIO PRESCRITO</small><strong>{exerciseEdit.original.name}</strong><span>{formatExercisePrescription(exerciseEdit.original)}</span></div>
              <p className="exercise-edit-copy">Esta ação abre a troca somente para a prescrição atual de <b>{student.name}</b>. Todos os treinos já registrados continuam intactos.</p>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit(null)}>Cancelar</button><button type="button" className="primary" onClick={() => setExerciseEdit({...exerciseEdit,step:"master-pin"})}>Continuar com o Mestre</button></div>
            </> : exerciseEdit.step === "master-pin" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">⌾</span><div><p className="eyebrow">AUTORIZAÇÃO DO MESTRE</p><h2 id="exercise-edit-title">Digite o PIN do Mestre</h2></div></div>
              <p className="exercise-edit-copy">O praticante pode solicitar a adaptação, mas somente o Mestre pode liberar a alteração desta prescrição.</p>
              <label className="exercise-master-pin">PIN do Mestre<input autoFocus type="password" inputMode="numeric" maxLength={4} value={exerciseMasterPin} onChange={event => { setExerciseMasterPin(event.target.value.replace(/\D/g, "")); setExerciseMasterPinError(false); }} onKeyDown={event => { if (event.key === "Enter") verifyExerciseMasterPin(); }} /></label>
              {exerciseMasterPinError && <p className="field-error" role="alert">PIN do Mestre incorreto. Tente novamente.</p>}
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"first-confirmation"})}>Voltar</button><button type="button" className="primary" disabled={exerciseMasterPin.length !== 4} onClick={verifyExerciseMasterPin}>Autorizar edição</button></div>
            </> : exerciseEdit.step === "selection" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">⌕</span><div><p className="eyebrow">ESCOLHA DO SUBSTITUTO</p><h2 id="exercise-edit-title">Buscar novo exercício</h2></div></div>
              <p className="exercise-edit-copy">Digite qualquer parte do nome. A lista será filtrada a cada letra.</p>
              <div className="exercise-replacement-form">
                <div className="builder-field"><span className="builder-field-label">Novo exercício</span><ExerciseAutocomplete autoFocus exercise={exerciseEdit.draft} catalog={adminExercises} onNameChange={updateExerciseEditName} onSelect={selectExerciseReplacement} /></div>
                <ExercisePrescriptionEditor exercise={exerciseEdit.draft} onChange={draft => setExerciseEdit({...exerciseEdit,draft})} />
              </div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"first-confirmation"})}>Voltar</button><button type="button" className="primary" disabled={!exerciseEdit.draft.name.trim() || !validateExercisePrescription(exerciseEdit.draft).valid || normalizeExerciseSearch(exerciseEdit.draft.name) === normalizeExerciseSearch(exerciseEdit.original.name)} onClick={() => setExerciseEdit({...exerciseEdit,step:"final-confirmation"})}>Continuar</button></div>
            </> : <>
              <div className="exercise-edit-heading"><span aria-hidden="true">!</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 2ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Tem certeza?</h2></div></div>
              <div className="exercise-change-preview"><div><small>EXERCÍCIO ATUAL</small><strong>{exerciseEdit.original.name}</strong><span>{formatExercisePrescription(exerciseEdit.original)}</span></div><b aria-hidden="true">→</b><div><small>NOVO EXERCÍCIO</small><strong>{exerciseEdit.draft.name.trim()}</strong><span>{formatExercisePrescription(exerciseEdit.draft)}</span></div></div>
              <p className="exercise-edit-copy">Ao confirmar, o bloco será reaberto caso já esteja concluído. A mudança ficará registrada abaixo dele como uma alteração feita pelo treinador.</p>
              <div className="history-safety-note"><span aria-hidden="true">◇</span><div><strong>O histórico está protegido</strong><small>Sessões anteriores com {exerciseEdit.original.name} não serão alteradas.</small></div></div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"selection"})}>Voltar</button><button type="button" className="primary" onClick={confirmExerciseReplacement}>Sim, confirmar alteração</button></div>
            </>}
          </section>
        </div>
  );
}
