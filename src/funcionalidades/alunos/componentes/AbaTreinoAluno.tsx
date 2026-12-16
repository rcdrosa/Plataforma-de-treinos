"use client";

import { splitCargaExercicio, validateCargaExercicioNumber } from "../../exercicios/carga-exercicio.mjs";
import { formatPrescricaoExercicio } from "../../treinos/prescricao-exercicio.mjs";
import { NOTA_EXERCICIO_MAX_LENGTH, notaExercicioFor } from "../../exercicios/notas-exercicio.mjs";
import { XP_RECOMPENSAS } from "../../gamificacao/progressao-xp.mjs";
import { executionCargaSubmissionAllowed } from "../clareza-experiencia-aluno.mjs";
import { HistoricoCargasTreinosStrip } from "../../treinos/componentes/HistoricoCargasTreinosStrip";
import { MoreMenu } from "../../../compartilhado/ui/MoreMenu";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Aba Treino de hoje: cabeçalho com progresso e o botão do topo (D-08: muda de rótulo, nunca desativa),
// um painel por bloco, uma ação visível por exercício; observação no menu "⋯".
// "Editar exercício" só aparece no acesso assistido do Mestre (o praticante sozinho não vê o botão).
// A carga é salva quando o praticante confirma o formulário (saveExerciseLoad), como antes.
export function AbaTreinoAluno({ ctx }: { ctx: AppController }) {
  const {
    assistidoAccessActive,
    conclusaoBloco,
    closeNotaExercicio,
    completedBlocos,
    conclusaoNotice,
    currentBlocos,
    currentTreino,
    currentTreinoArchived,
    currentTreinoChanges,
    deleteNotaExercicio,
    doneBlocos,
    editingNotasExercicio,
    editingCarga,
    notaExercicioDrafts,
    notasExercicio,
    cargaDraft,
    cargaEditButtons,
    historicoCargasForExercicio,
    nextLetraTreino,
    notaKeyFor,
    openExercicioEditor,
    openNotaExercicio,
    persistNotaExercicio,
    preferredCargaExercicio,
    progress,
    saveCargaExercicio,
    setDoneBlocos,
    setEditingCarga,
    setNotaExercicioDrafts,
    setHadCafe,
    setHadCha,
    setCargaDraft,
    setShowConclusaoTreinoConfirmation,
    situacaoPrescricao,
  } = ctx;
  const total = currentBlocos.length;
  // C5: sem prescrição não há treino para mostrar (nada de plano padrão).
  if (situacaoPrescricao.estado !== "ativa") return <section className="gr-panel" role="status"><p className="gr-empty">{situacaoPrescricao.mensagem}</p></section>;
  return (
    (<div className="gr-training gr-stack">
            <header className="workout-action-bar" role="region" aria-label="Progresso e finalização do treino">
              <div className="gr-train-title">
                <h1 className="gr-title workout-title">Treino {nextLetraTreino} · {currentTreino.name}</h1>
                {currentTreinoArchived && <span className="archived-model gr-chip">Modelo arquivado · prescrição existente preservada</span>}
                <div className="gr-train-progress"><span className="gr-bar linear-progress" role="progressbar" aria-label="Progresso dos blocos" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completedBlocos}><i style={{width:`${progress}%`}} /></span><strong>{completedBlocos} de {total} {total === 1 ? "bloco concluído" : "blocos concluídos"}</strong></div>
              </div>
              <button className="primary gr-btn-lg gr-finish" disabled={total === 0} onClick={() => { setHadCafe(false); setHadCha(false); setShowConclusaoTreinoConfirmation(true); }}>{conclusaoBloco.kind === "empty" ? "Encerrar ou abandonar" : <>Finalizar treino · +{XP_RECOMPENSAS.workout.toLocaleString("pt-BR")} pontos</>}</button>
            </header>
            {conclusaoNotice && <p className="history-notice" role="alert">{conclusaoNotice}</p>}
            <div className="workout-block-list gr-stack">
              {currentBlocos.map((bloco,blocoIndex) => {
                const blocoDone=doneBlocos.includes(bloco.id);
                const blocoChanges=currentTreinoChanges.filter(change => change.blockId === bloco.id);
                return <section className={`workout-block-card gr-panel ${blocoDone ? "block-done done" : ""}`} aria-label={`${bloco.name}: ${blocoDone?"bloco concluído":"bloco pendente"}`} key={bloco.id}>
                <header className="workout-block-header gr-block-head">
                  <h2 className="gr-pt"><span>{nextLetraTreino}{blocoIndex+1} · {bloco.name}</span></h2>
                  <span className="gr-mute gr-rounds">{bloco.rounds} {bloco.rounds === 1 ? "volta" : "voltas"}</span>
                  {blocoDone&&<span className="block-complete-status gr-chip ok">✓ Concluído</span>}
                  <button type="button" className={`block-complete-button ${blocoDone ? "secondary gr-btn-sm" : "gr-btn gr-btn-ok"}`} aria-pressed={blocoDone} onClick={() => setDoneBlocos(blocoDone ? doneBlocos.filter(id => id !== bloco.id) : [...new Set([...doneBlocos,bloco.id])])}>{blocoDone ? "Reabrir bloco" : "✓ Concluir bloco"}</button>
                </header>
                <div className="block-exercises">{bloco.exercises.map((exercicio,exercicioIndex) => {
                  const history=historicoCargasForExercicio(exercicio);
                  const historicoCargasStripId=`${bloco.id}:${exercicio.id}`;
                  const current=preferredCargaExercicio(exercicio);
                  const cargaReference=current;
                  const cargaParts=splitCargaExercicio(current || "0 kg");
                  const cargaValidation=validateCargaExercicioNumber(cargaDraft);
                  const canConfirmCarga=executionCargaSubmissionAllowed(cargaDraft,cargaValidation);
                  const notaExercicioKeyValue=notaKeyFor(bloco.id,exercicio.id);
                  const savedNotaExercicio=notaExercicioFor(notasExercicio,notaExercicioKeyValue);
                  const editingNotaExercicio=editingNotasExercicio.includes(notaExercicioKeyValue);
                  return <div className="block-exercise-row gr-ex" key={exercicio.id}>
                    <span className="exercise-order gr-chip" aria-hidden="true">{exercicioIndex+1}</span>
                    <div className="exercise-name"><strong>{exercicio.name}</strong><span className="gr-chip on">{formatPrescricaoExercicio(exercicio)}</span></div>
                    <div className="load-editor gr-ex-action">{editingCarga === exercicio.id ? <form className="load-input" onSubmit={event => { event.preventDefault(); if(canConfirmCarga) saveCargaExercicio(exercicio,cargaReference,historicoCargasStripId); }}><span className="load-number-field"><input autoFocus type="number" min="0" step="any" value={cargaDraft} placeholder="Carga" onChange={e => setCargaDraft(e.target.value)} aria-label={`Carga executada de ${exercicio.name}`} /><b>{cargaParts.reference || "kg"}</b></span><span className={`load-input-actions ${cargaDraft.trim() ? "saving" : "clearing"}`}><button type="submit" disabled={!canConfirmCarga}>{cargaDraft.trim() ? "Salvar" : "Limpar nesta execução"}</button><button type="button" className="secondary" onClick={() => { setEditingCarga(null); setCargaDraft(""); }}>Cancelar</button></span>{!cargaValidation.valid && cargaDraft && <small className="field-error">{cargaValidation.message}</small>}</form> : <span className="current-load">{current && <b className="gr-val">{current}</b>}<button type="button" className="secondary gr-btn-sm" ref={node => { cargaEditButtons.current[historicoCargasStripId] = node; }} title="Registrar a carga realmente utilizada nesta execução" aria-label={current ? `Editar carga de ${exercicio.name}` : `Registrar carga de ${exercicio.name}`} onClick={() => { setEditingCarga(exercicio.id); setCargaDraft(current ? splitCargaExercicio(current).number : ""); }}>{current ? "Editar" : <><span className="gr-tab-long">Registrar carga</span><span className="gr-tab-short" aria-hidden="true">+ Carga</span></>}</button></span>}
                      {history.length > 0 && <HistoricoCargasTreinosStrip exercicioId={historicoCargasStripId} exercicioNome={exercicio.name} history={history} />}
                    </div>
                    <MoreMenu label={`Mais ações para ${exercicio.name}`}>
                      <button type="button" className="exercise-note-add" onClick={() => openNotaExercicio(notaExercicioKeyValue)}>{savedNotaExercicio ? "Editar observação" : "+ Observação"}</button>
                      {savedNotaExercicio && <button type="button" className="exercise-note-delete gr-danger" onClick={() => deleteNotaExercicio(notaExercicioKeyValue)}>Apagar observação</button>}
                      {assistidoAccessActive && <button type="button" className="exercise-edit-button" onClick={() => openExercicioEditor(bloco.id,exercicio)}>Editar exercício</button>}
                    </MoreMenu>
                    {(editingNotaExercicio || savedNotaExercicio) && <aside className={`exercise-note ${savedNotaExercicio ? "has-note" : ""}`}>
                      {editingNotaExercicio ? <>
                        <label htmlFor={`exercise-note-${bloco.id}-${exercicio.id}`}>Observação pessoal</label>
                        <textarea id={`exercise-note-${bloco.id}-${exercicio.id}`} autoFocus maxLength={NOTA_EXERCICIO_MAX_LENGTH} rows={3} value={notaExercicioDrafts[notaExercicioKeyValue] ?? savedNotaExercicio} onChange={event => setNotaExercicioDrafts(current => ({ ...current, [notaExercicioKeyValue]: event.target.value }))} />
                        <small>{(notaExercicioDrafts[notaExercicioKeyValue] ?? savedNotaExercicio).length}/{NOTA_EXERCICIO_MAX_LENGTH}</small>
                        <span><button type="button" className="primary gr-btn-sm" onClick={() => persistNotaExercicio(notaExercicioKeyValue)}>Salvar</button><button type="button" className="secondary gr-btn-sm" onClick={() => closeNotaExercicio(notaExercicioKeyValue)}>Cancelar</button></span>
                      </> : <><small>Observação pessoal</small><p>{savedNotaExercicio}</p></>}
                    </aside>}
                  </div>
                })}</div>
                {blocoChanges.length > 0 && <div className="block-change-log" aria-label={`Alterações do bloco ${blocoIndex+1}`}>
                  {blocoChanges.map(change => <article key={change.id}><span aria-hidden="true">↻</span><div><small>Exercício modificado pelo treinador · {new Date(change.changedAt).toLocaleDateString("pt-BR")}</small><strong>{change.previousName} <b>→</b> {change.replacementName}</strong></div></article>)}
                </div>}
              </section> })}
            </div>

            </div>)
  );
}
