"use client";

import { prescricaoFieldsFromCatalogo } from "../prescricao-exercicio.mjs";
import type { NivelTreino } from "../../../compartilhado/tipos";
import { ExercicioAutocomplete } from "../../exercicios/componentes/ExercicioAutocomplete";
import { PrescricaoExercicioEditor } from "./PrescricaoExercicioEditor";
import { niveisTreino } from "../../../compartilhado/armazenamento/dados-iniciais";
import { normalizeExercicioSearch } from "../../../compartilhado/utilitarios/utilitarios";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Criador/editor de treinos (também usado em ?area=criador-treino).
export function TelaCriadorTreino({ ctx }: { ctx: AppController }) {
  const {
    addExercicioToBloco,
    addBlocoTreino,
    adminExercicios,
    closeCriadorTreino,
    duplicatingTreinoNome,
    removeExercicioBloco,
    removeBlocoTreino,
    salvarTreino,
    savingTreino,
    setTreinoDraft,
    updateExercicioBloco,
    updateBlocoTreino,
    criadorTreinoStandalone,
    treinoDraft,
    treinoSaveAttempted,
    treinoSaveNotice,
  } = ctx;
  return (
    <div className={criadorTreinoStandalone ? "workout-creator-page page-enter" : "modal-backdrop"} onClick={criadorTreinoStandalone ? undefined : closeCriadorTreino}>
          <section className={criadorTreinoStandalone ? "grimoire-modal workout-creator-content" : "grimoire-modal"} onClick={e => e.stopPropagation()}>
            <button className="modal-close" aria-label="Fechar" onClick={closeCriadorTreino}>×</button>
            <div className="grimoire-title"><span aria-hidden="true">📖</span><div><p className="eyebrow">Biblioteca de treinos</p><h2>{treinoDraft.id ? "Editar treino" : duplicatingTreinoNome ? "Duplicar treino" : "Novo treino"}</h2>{duplicatingTreinoNome && <small className="duplicate-workout-source">Baseado em “{duplicatingTreinoNome}” · edite antes de salvar a nova cópia</small>}</div></div>
            <form className="grimoire-form" onSubmit={salvarTreino}>
              <div className="grimoire-fields">
                <label>Nome do treino<input value={treinoDraft.name} onChange={e => setTreinoDraft({...treinoDraft, name:e.target.value})} placeholder="Ex.: Força de Base" /></label>
                <label>Nível do treino<select value={treinoDraft.tier} onChange={e => setTreinoDraft({...treinoDraft, tier:e.target.value as NivelTreino})}>{niveisTreino.map(tier => <option value={tier.value} key={tier.value}>{tier.label}</option>)}</select></label>
              </div>
              <div className="block-builder-list">
                {treinoDraft.blocks.map((bloco,blocoIndex) => <section className="block-builder-card" key={bloco.id}>
                  <header><span>{String(blocoIndex+1).padStart(2,"0")}</span><label>Nome do bloco<input value={bloco.name} onChange={e => updateBlocoTreino(bloco.id,{name:e.target.value})} placeholder={`Bloco ${blocoIndex+1}`} /></label><label className="rounds-field">Voltas<input type="number" min="1" max="20" value={bloco.rounds} onChange={e => updateBlocoTreino(bloco.id,{rounds:Number(e.target.value)})} /></label>{treinoDraft.blocks.length > 1 && <button type="button" className="remove-button" onClick={() => removeBlocoTreino(bloco.id)}>Remover bloco</button>}</header>
                  <div className="builder-exercises">{bloco.exercises.map((exercicio,index) => <div className="builder-exercise-row" key={exercicio.id}><span>{index+1}</span><div className="builder-field"><span className="builder-field-label">Exercício</span><ExercicioAutocomplete exercicio={exercicio} catalogo={adminExercicios} onNameChange={(value) => { const exact=adminExercicios.find(item => normalizeExercicioSearch(item.name) === normalizeExercicioSearch(value)); updateExercicioBloco(bloco.id,exercicio.id,exact ? prescricaoFieldsFromCatalogo(exact,exercicio) : {name:value,catalogExerciseId:undefined}); }} onSelect={(item) => updateExercicioBloco(bloco.id,exercicio.id,prescricaoFieldsFromCatalogo(item,exercicio))} /></div><PrescricaoExercicioEditor exercicio={exercicio} showValidation={treinoSaveAttempted} onChange={next => updateExercicioBloco(bloco.id,exercicio.id,next)} /><button type="button" className="remove-button" onClick={() => removeExercicioBloco(bloco.id,exercicio.id)}>Remover</button></div>)}</div>
                  <button type="button" className="add-exercise-button" onClick={() => addExercicioToBloco(bloco.id)}>+ Adicionar exercício ao bloco</button>
                </section>)}
              </div>
              <button type="button" className="add-block-button" onClick={addBlocoTreino}>+ Adicionar novo bloco</button>
              {treinoSaveNotice && <p className="history-notice" role="status">{treinoSaveNotice}</p>}
              <div className="form-actions"><button type="button" className="secondary" onClick={closeCriadorTreino}>Voltar</button><button className="primary" type="submit" disabled={savingTreino}>{savingTreino ? "Salvando…" : treinoDraft.id ? "Salvar alterações" : duplicatingTreinoNome ? "Salvar cópia" : "Adicionar à biblioteca"}</button></div>
            </form>
          </section>
        </div>
  );
}
