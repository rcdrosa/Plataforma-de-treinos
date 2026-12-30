"use client";

import { normalizeNivelTreino, nivelTreinoMeta } from "../../treinos/niveis-treino.mjs";
import type { NivelTreino } from "../../../compartilhado/tipos";
import { contar } from "../../../compartilhado/utilitarios/plural.mjs";
import { CRIADOR_ADMINISTRADOR, criadorDoTreino } from "../../treinos/autoria-treino.mjs";
import { normalizePlanoCiclo } from "../../../compartilhado/utilitarios/normalizadores";
import { niveisTreino } from "../../../compartilhado/armazenamento/dados-iniciais";
import { sequenciaLabel, letrasTreino } from "../../../compartilhado/utilitarios/utilitarios";
import { useState } from "react";
import { MoreMenu } from "../../../compartilhado/ui/MoreMenu";
import { podeRemoverTreino } from "../../treinos/autoria-treino.mjs";
import { MENSAGEM_CICLOS_PRESCRICAO } from "../../treinos/confirmacao-prescricao.mjs";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Aba Treinos: sub-abas Prescrever (sequência de cada praticante e prescrições em andamento) e Biblioteca (modelos).
export function AbaTreinosTreinador({ ctx }: { ctx: AppController }) {
  const {
    accessibleAdminAlunos,
    clearSequenciaPrescricao,
    completedPlanosCiclo,
    currentPlanoPrescricao,
    currentRole,
    planosCiclo,
    prescricaoCiclo,
    duplicateTreino,
    filteredPickerTreinos,
    focusAlunoPrescricao,
    markPrescricaoEdited,
    moveTreinoPrescricao,
    openWorkoutBuilder,
    prescribeCiclos,
    prescricaoNotice,
    prescricaoSearch,
    prescricaoSearchRef,
    prescriptionStudents,
    prescricaoSubmitRef,
    nivelPrescricao,
    relevantPrescricaoConflicts,
    removeTreino,
    route,
    restoreTreinoQuarentenado,
    selectAlunoPrescricao,
    selectedPickerTreinos,
    setPrescricaoCiclo,
    setPendingTreinoPermanentDelete,
    setPrescricaoSearch,
    setNivelPrescricao,
    setPreviewTreino,
    setTreinoDeleteConfirmation,
    setQuarentenaTreinosView,
    setNivelTreinoFilter,
    toggleTreinoPrescricao,
    visibleBibliotecaTreinos,
    treinoArchiveSnapshots,
    treinoInUse,
    treinoEditavel,
    bibliotecaTreinos,
    bibliotecaTreinosNotice,
    quarentenaTreinos,
    quarentenaTreinosView,
    nivelTreinoFilter,
  } = ctx;
  // Abre na Biblioteca quando o endereço pede (?aba=treinos); senão em Prescrever.
  const [view, setView] = useState<"prescribe" | "library">(route.trainerWorkoutLibrary ? "library" : "prescribe");
  return (
    <div className="workouts-admin">
                {bibliotecaTreinosNotice && <p className="history-notice" role="status">{bibliotecaTreinosNotice}</p>}
                {completedPlanosCiclo.some(([id]) => prescriptionStudents.some(item => item.id === id)) && <div className="cycle-alert"><span aria-hidden="true">!</span><div><strong>Ciclos concluídos</strong><div className="cycle-alert-actions">{completedPlanosCiclo.filter(([id]) => prescriptionStudents.some(item => item.id === id)).map(([id]) => <button type="button" key={id} onClick={() => { setView("prescribe"); focusAlunoPrescricao(id); }}>{prescriptionStudents.find(item => item.id === id)?.name} aguarda nova prescrição</button>)}</div></div></div>}
                <div className="workouts-topbar"><div className="gr-subtabs gr-chips" role="group" aria-label="Seções de Treinos"><button type="button" className="gr-chip" aria-pressed={view === "prescribe"} onClick={() => setView("prescribe")}>Prescrever</button><button type="button" className="gr-chip" aria-pressed={view === "library"} onClick={() => setView("library")}>Biblioteca <b>{bibliotecaTreinos.length}</b></button></div>{!(view === "library" && quarentenaTreinosView) && <button type="button" className="primary" onClick={() => openWorkoutBuilder()}>+ Novo treino</button>}</div>
                {view === "prescribe" && <>
                {bibliotecaTreinos.length === 0 && <p className="picker-empty" role="status">Nenhum treino criado ainda. Use «+ Novo treino», no alto desta aba, para criar o primeiro.</p>}
                <form className="sequence-prescription" onSubmit={prescribeCiclos}>
                  <div className="prescription-heading"><div><h2 className="gr-pt">Montar sequência de treinos</h2><small>Escolha de 1 a 4 treinos. A ordem selecionada define A, B, C e D.</small></div><div className="sequence-summary"><small>Sequência atual</small><strong>{prescricaoCiclo.workoutIds.length ? sequenciaLabel(prescricaoCiclo.workoutIds.length) : "—"}</strong></div></div>
                  {prescriptionStudents.length ? <><div className="prescription-fields"><label>Aluno<select value={prescricaoCiclo.student} onChange={e => selectAlunoPrescricao(e.target.value)}>{prescriptionStudents.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Número de ciclos<input type="number" min="1" max="20" required value={prescricaoCiclo.totalCycles || ""} onChange={e=>{markPrescricaoEdited();setPrescricaoCiclo({...prescricaoCiclo,totalCycles:Number(e.target.value)||0})}} /></label></div>
                  <div className="workout-picker">
                    <div className="list-heading"><strong>Selecione os treinos da sequência</strong><small>{prescricaoCiclo.workoutIds.length}/4 escolhidos</small></div>
                    <div className="prescription-picker-controls"><label>Buscar treino<input ref={prescricaoSearchRef} type="search" value={prescricaoSearch} onChange={event => setPrescricaoSearch(event.target.value)} placeholder="Buscar por nome" /></label><button type="button" className="secondary" disabled={!prescricaoSearch} onClick={() => setPrescricaoSearch("")}>Limpar busca</button><label>Nível<select value={nivelPrescricao} onChange={event => setNivelPrescricao(event.target.value as NivelTreino | "all")}><option value="all">Todos os níveis</option>{niveisTreino.map(tier => <option key={tier.value} value={tier.value}>{tier.label}</option>)}</select></label></div>
                    {selectedPickerTreinos.length > 0 && <><h4 className="picker-group-heading">Selecionados na ordem A–D</h4><div className="workout-picker-grid">{selectedPickerTreinos.map((workout, index) => <button type="button" className="selected" aria-pressed={true} key={workout.id} onClick={() => toggleTreinoPrescricao(workout.id)}><span>{letrasTreino[index]}</span><div><strong title={workout.name}>{workout.name}</strong><small>{nivelTreinoMeta(normalizeNivelTreino(workout.tier)).label} · {contar(workout.blocks.length, "bloco", "blocos")} · {contar(workout.blocks.reduce((sum, bloco) => sum + bloco.exercises.length, 0), "exercício", "exercícios")}{currentPlanoPrescricao?.workoutIds.includes(workout.id) ? " · Na prescrição atual" : ""}</small></div><b>Selecionado</b></button>)}</div></>}
                    <h4 className="picker-group-heading">Outros treinos</h4>
                    {filteredPickerTreinos.length ? <div className="workout-picker-grid">{filteredPickerTreinos.map(workout => <button type="button" aria-pressed={false} key={workout.id} onClick={() => toggleTreinoPrescricao(workout.id)}><span>+</span><div><strong title={workout.name}>{workout.name}</strong><small>{nivelTreinoMeta(normalizeNivelTreino(workout.tier)).label} · {contar(workout.blocks.length, "bloco", "blocos")} · {contar(workout.blocks.reduce((sum, bloco) => sum + bloco.exercises.length, 0), "exercício", "exercícios")}{currentPlanoPrescricao?.workoutIds.includes(workout.id) ? " · Na prescrição atual" : ""}</small></div><b>Adicionar</b></button>)}</div> : bibliotecaTreinos.length === 0 ? null : <p className="picker-empty" role="status">Nenhum treino encontrado para a busca e o nível selecionados.</p>}
                  </div>
                  {prescricaoCiclo.workoutIds.length > 0 && <div className="sequence-order"><small>Ordem da sequência</small><div>{prescricaoCiclo.workoutIds.map((id,index) => { const workout=bibliotecaTreinos.find(item=>item.id===id); return <span key={id}><b>{letrasTreino[index]}</b><em>{workout?.name || "Treino"}</em><i><button type="button" aria-label={`Mover ${workout?.name} para a esquerda`} disabled={index===0} onClick={()=>moveTreinoPrescricao(index,-1)}>←</button><button type="button" aria-label={`Mover ${workout?.name} para a direita`} disabled={index===prescricaoCiclo.workoutIds.length-1} onClick={()=>moveTreinoPrescricao(index,1)}>→</button></i></span> })}</div></div>}
                  <div className="prescription-actions"><p><strong>{prescriptionStudents.find(item => item.id === prescricaoCiclo.student)?.name}</strong> · {prescricaoCiclo.workoutIds.length ? sequenciaLabel(prescricaoCiclo.workoutIds.length) : "Sem treinos"} · {prescricaoCiclo.totalCycles ? <>{contar(prescricaoCiclo.totalCycles, "ciclo", "ciclos")} × {contar(prescricaoCiclo.workoutIds.length, "treino", "treinos")} = <strong>{contar(prescricaoCiclo.totalCycles*prescricaoCiclo.workoutIds.length, "sessão", "sessões")}</strong></> : MENSAGEM_CICLOS_PRESCRICAO}</p><button type="button" className="secondary" disabled={!prescricaoCiclo.workoutIds.length} onClick={clearSequenciaPrescricao}>Limpar sequência</button><button ref={prescricaoSubmitRef} className="primary" type="submit" disabled={!prescricaoCiclo.student || prescricaoCiclo.workoutIds.length===0}>Prescrever sequência {prescricaoCiclo.workoutIds.length ? sequenciaLabel(prescricaoCiclo.workoutIds.length) : ""}</button></div>
                  {prescricaoNotice && <div className="prescription-sync-confirmation" role="status" aria-live="polite"><span>✓</span><div><strong>Prescrição sincronizada</strong><small>{prescricaoNotice}</small></div></div>}</> : <div className="counselor-empty"><strong>{relevantPrescricaoConflicts ? "Alunos indisponíveis por conflito de responsabilidade" : currentRole === "guild-master" ? "Nenhum aluno disponível para o administrador" : "Nenhum aluno vinculado a este treinador"}</strong><small>{currentRole === "guild-master" ? "Os alunos vinculados a treinadores ativos permanecem disponíveis nas áreas de supervisão." : "O administrador precisa criar um vínculo antes que este treinador possa prescrever treinos."} A Biblioteca geral permanece disponível abaixo.</small></div>}
                </form>
                <div className="section-toolbar prescription-section-title"><div><strong>Prescrições em andamento</strong><small>Progresso das sequências atuais</small></div></div><div className="student-cycle-list">{accessibleAdminAlunos.map(item=>{ const rawPlan=Object.hasOwn(planosCiclo,item.id)?planosCiclo[item.id]:undefined; if(!rawPlan) return null; const plan=normalizePlanoCiclo(rawPlan); const count=plan.workoutIds.length; const total=plan.totalCycles*count; const nextIndex=plan.completed.length%count; const nextId=plan.workoutIds[nextIndex]; const nextModelo=plan.workoutSnapshots?.[nextId] || bibliotecaTreinos.find(workout=>workout.id===nextId) || quarentenaTreinos.find(entry=>entry.workout.id===nextId)?.workout || treinoArchiveSnapshots[nextId]; const archived=!bibliotecaTreinos.some(workout=>workout.id===nextId) && Boolean(nextModelo); return <div key={item.id}><strong>{item.name} · {sequenciaLabel(count)}</strong><span>{Math.min(plan.completed.length,total)} / {total} treinos</span><progress max={total} value={plan.completed.length} /><small>{plan.completed.length >= total ? "Ciclo concluído · prescrever novos treinos" : `Próximo: ${letrasTreino[nextIndex]} · ${nextModelo?.name || "Treino"}${archived ? " · modelo arquivado" : ""}`}</small></div>})}</div>
                </>}
                {view === "library" && <>
                <div className="section-toolbar"><div><strong>{quarentenaTreinosView ? "Treinos ocultos" : "Biblioteca de treinos"}</strong><small>{quarentenaTreinosView ? "Restaure modelos ou exclua definitivamente os não essenciais" : "Crie modelos universais com blocos, voltas, exercícios e repetições"}</small></div><span className="workout-quarantine-toolbar">{currentRole === "guild-master" && <button type="button" className="secondary" onClick={() => setQuarentenaTreinosView(!quarentenaTreinosView)}>{quarentenaTreinosView ? "Voltar à Biblioteca" : `Ocultos (${quarentenaTreinos.length})`}</button>}</span></div>
                {quarentenaTreinosView ? <div className="workout-quarantine-grid">{quarentenaTreinos.length ? quarentenaTreinos.map(entry => <article className="workout-quarantine-card" key={entry.workout.id}><header><div><small>Arquivado em {new Date(entry.archivedAt).toLocaleDateString("pt-BR")}</small><strong>{entry.workout.name}</strong></div><em className={`workout-tier-badge ${normalizeNivelTreino(entry.workout.tier)}`}>{nivelTreinoMeta(normalizeNivelTreino(entry.workout.tier)).label}</em></header><p>{contar(entry.workout.blocks.length, "bloco", "blocos")} · {contar(entry.workout.blocks.reduce((total,bloco)=>total+bloco.exercises.length,0), "exercício", "exercícios")} · ID preservado</p><footer><button type="button" className="secondary" onClick={() => restoreTreinoQuarentenado(entry.workout.id)}>Restaurar treino</button><button type="button" className="remove-button" onClick={() => { setPendingTreinoPermanentDelete(entry.workout.id); setTreinoDeleteConfirmation(""); }}>Excluir permanentemente</button></footer></article>) : <div className="quarantine-empty"><strong>Não há itens ocultos</strong></div>}</div> : <>
                <div className="workout-tier-filter" role="group" aria-label="Filtrar biblioteca por nível do treino">
                  {niveisTreino.map(tier => {
                    const active = nivelTreinoFilter === tier.value;
                    const count = bibliotecaTreinos.filter(workout => normalizeNivelTreino(workout.tier) === tier.value).length;
                    return <button type="button" className={`${tier.value} ${active ? "active" : ""}`} aria-pressed={active} title={tier.description} key={tier.value} onClick={() => setNivelTreinoFilter(active ? "all" : tier.value)}><span><strong>{tier.label}</strong><small>{tier.description}</small></span><b>{count}</b></button>;
                  })}
                  <p>{nivelTreinoFilter === "all" ? "Todos os níveis estão visíveis." : `Exibindo somente treinos de nível ${nivelTreinoMeta(nivelTreinoFilter).label}. Clique novamente no nível ativo para ver todos.`}</p>
                </div>
                {visibleBibliotecaTreinos.length ? <div className="workout-library-grid">{visibleBibliotecaTreinos.map((workout,index) => { const tier=normalizeNivelTreino(workout.tier); const exercicioCount=workout.blocks.reduce((sum,bloco)=>sum+bloco.exercises.length,0); const inUse=treinoInUse(workout.id); const editavel=treinoEditavel(workout); return <article className={`tier-${tier}`} key={workout.id}><header><span>{String(index+1).padStart(2,"0")}</span><div><strong>{workout.name}</strong><small>Treino universal{inUse ? " · em prescrição" : ""}{editavel ? "" : criadorDoTreino(workout) === CRIADOR_ADMINISTRADOR ? " · criado pelo administrador" : " · criado por outro treinador"}</small></div><em className={`workout-tier-badge ${tier}`}>{nivelTreinoMeta(tier).label}</em></header><div className="template-stats"><span><b>{workout.blocks.length}</b> {workout.blocks.length === 1 ? "bloco" : "blocos"}</span><span><b>{exercicioCount}</b> {exercicioCount === 1 ? "exercício" : "exercícios"}</span></div><div className="template-blocks">{workout.blocks.map((bloco,blocoIndex)=><p key={bloco.id}><b>{blocoIndex+1}</b><span>{bloco.name}</span><small>{bloco.rounds} {Number(bloco.rounds)===1?"volta":"voltas"} · {bloco.exercises.length} {bloco.exercises.length===1?"exercício":"exercícios"}</small></p>)}</div><footer><button type="button" className="secondary workout-preview-button" aria-label={`Visualizar ${workout.name}`} onClick={()=>setPreviewTreino(workout)}>Visualizar</button>{editavel && <button type="button" className="secondary" onClick={()=>openWorkoutBuilder(workout)}>Editar</button>}<MoreMenu label={`Mais ações para ${workout.name}`}><button type="button" className="duplicate-workout-button" aria-label={`Duplicar ${workout.name}`} onClick={()=>duplicateTreino(workout)}>Duplicar</button>{podeRemoverTreino(currentRole) && <button type="button" className="remove-button" title="Enviar treino para os ocultos" onClick={()=>removeTreino(workout.id)}>Remover treino</button>}</MoreMenu></footer></article> })}</div> : <div className="workout-tier-empty"><span>◇</span>{bibliotecaTreinos.length ? <><strong>Nenhum treino neste nível</strong><small>Crie um novo treino ou escolha outro selo da biblioteca.</small></> : <><strong>Nenhum treino cadastrado.</strong><small>Use Novo treino para criar o primeiro.</small></>}</div>}</>}
                </>}
              </div>
  );
}
