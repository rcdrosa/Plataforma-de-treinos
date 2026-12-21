"use client";

import { formatPrescricaoExercicio, validatePrescricaoExercicio } from "../prescricao-exercicio.mjs";
import { ExercicioAutocomplete } from "../../exercicios/componentes/ExercicioAutocomplete";
import { PrescricaoExercicioEditor } from "./PrescricaoExercicioEditor";
import { normalizeExercicioSearch } from "../../../compartilhado/utilitarios/utilitarios";
import type { AppController } from "../../../app/hooks/use-app-controller";
import { nomeExibicaoAluno } from "../../alunos/cadastro-aluno.mjs";

// Janela para ajustar a prescrição de um exercício dentro do treino (séries, repetições, carga).
export function ExercicioEditModal({ ctx }: { ctx: AppController }) {
  const {
    adminExercicios,
    confirmExercicioReplacement,
    exercicioEdit,
    administradorExercicioPin,
    administradorExercicioPinError,
    selectExercicioReplacement,
    setExercicioEdit,
    setAdministradorExercicioPin,
    setAdministradorExercicioPinError,
    student,
    updateExercicioEditName,
    verifyAdministradorExercicioPin,
  } = ctx;
  if (!(exercicioEdit)) return null;
  return (
    <div className="modal-backdrop exercise-edit-backdrop" onClick={() => setExercicioEdit(null)}>
          <section className="exercise-edit-modal" role="dialog" aria-modal="true" aria-labelledby="exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição de exercício" onClick={() => setExercicioEdit(null)}>×</button>
            {exercicioEdit.step === "first-confirmation" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">↻</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 1ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Editar exercício?</h2></div></div>
              <div className="exercise-current-card"><small>Exercício prescrito</small><strong>{exercicioEdit.original.name}</strong><span>{formatPrescricaoExercicio(exercicioEdit.original)}</span></div>
              <p className="exercise-edit-copy">Esta ação abre a troca somente para a prescrição atual de <b>{nomeExibicaoAluno(student)}</b>. Todos os treinos já registrados continuam intactos.</p>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExercicioEdit(null)}>Cancelar</button><button type="button" className="primary" onClick={() => setExercicioEdit({...exercicioEdit,step:"master-pin"})}>Continuar com o administrador</button></div>
            </> : exercicioEdit.step === "master-pin" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">⌾</span><div><p className="eyebrow">Autorização do administrador</p><h2 id="exercise-edit-title">Digite o PIN do administrador</h2></div></div>
              <p className="exercise-edit-copy">O aluno pode solicitar a adaptação, mas somente o administrador pode liberar a alteração desta prescrição.</p>
              <label className="exercise-master-pin">PIN do administrador<input autoFocus type="password" inputMode="numeric" maxLength={4} value={administradorExercicioPin} onChange={event => { setAdministradorExercicioPin(event.target.value.replace(/\D/g, "")); setAdministradorExercicioPinError(""); }} onKeyDown={event => { if (event.key === "Enter") verifyAdministradorExercicioPin(); }} /></label>
              {administradorExercicioPinError && <p className="field-error" role="alert">{administradorExercicioPinError}</p>}
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExercicioEdit({...exercicioEdit,step:"first-confirmation"})}>Voltar</button><button type="button" className="primary" disabled={administradorExercicioPin.length !== 4} onClick={verifyAdministradorExercicioPin}>Autorizar edição</button></div>
            </> : exercicioEdit.step === "selection" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">⌕</span><div><p className="eyebrow">Escolha do substituto</p><h2 id="exercise-edit-title">Buscar novo exercício</h2></div></div>
              <p className="exercise-edit-copy">Digite qualquer parte do nome. A lista será filtrada a cada letra.</p>
              <div className="exercise-replacement-form">
                <div className="builder-field"><span className="builder-field-label">Novo exercício</span><ExercicioAutocomplete autoFocus exercicio={exercicioEdit.draft} catalogo={adminExercicios} onNameChange={updateExercicioEditName} onSelect={selectExercicioReplacement} /></div>
                <PrescricaoExercicioEditor exercicio={exercicioEdit.draft} onChange={draft => setExercicioEdit({...exercicioEdit,draft})} />
              </div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExercicioEdit({...exercicioEdit,step:"first-confirmation"})}>Voltar</button><button type="button" className="primary" disabled={!exercicioEdit.draft.name.trim() || !validatePrescricaoExercicio(exercicioEdit.draft).valid || normalizeExercicioSearch(exercicioEdit.draft.name) === normalizeExercicioSearch(exercicioEdit.original.name)} onClick={() => setExercicioEdit({...exercicioEdit,step:"final-confirmation"})}>Continuar</button></div>
            </> : <>
              <div className="exercise-edit-heading"><span aria-hidden="true">!</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 2ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Tem certeza?</h2></div></div>
              <div className="exercise-change-preview"><div><small>Exercício atual</small><strong>{exercicioEdit.original.name}</strong><span>{formatPrescricaoExercicio(exercicioEdit.original)}</span></div><b aria-hidden="true">→</b><div><small>Novo exercício</small><strong>{exercicioEdit.draft.name.trim()}</strong><span>{formatPrescricaoExercicio(exercicioEdit.draft)}</span></div></div>
              <p className="exercise-edit-copy">Ao confirmar, o bloco será reaberto caso já esteja concluído. A mudança ficará registrada abaixo dele como uma alteração feita pelo treinador.</p>
              <div className="history-safety-note"><span aria-hidden="true">◇</span><div><strong>O histórico está protegido</strong><small>Sessões anteriores com {exercicioEdit.original.name} não serão alteradas.</small></div></div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExercicioEdit({...exercicioEdit,step:"selection"})}>Voltar</button><button type="button" className="primary" onClick={confirmExercicioReplacement}>Sim, confirmar alteração</button></div>
            </>}
          </section>
        </div>
  );
}
