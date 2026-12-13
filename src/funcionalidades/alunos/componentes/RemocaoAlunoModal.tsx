"use client";

import { GameAvatar, avatarStageForNivel } from "../../gamificacao/componentes/GameAvatar";
import { matchesPermanentDeleteConfirmation } from "../../treinos/operacoes-treino.mjs";
import { avatarStages } from "../../../compartilhado/armazenamento/dados-iniciais";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Confirmação para remover um praticante (mostra a trajetória que será afetada).
export function RemocaoAlunoModal({ ctx }: { ctx: AppController }) {
  const {
    confirmRemocaoAluno,
    pendingRemocaoAluno,
    pendingAlunoRemocao,
    pendingRemocaoTrajectory,
    alunoDeleteConfirmation,
    remocaoAlunoError,
    removingAluno,
    reviewRemocaoAluno,
    setPendingRemocaoAluno,
    setAlunoDeleteConfirmation,
    setRemocaoAlunoError,
  } = ctx;
  if (!(pendingRemocaoAluno && pendingAlunoRemocao && pendingRemocaoTrajectory)) return null;
  return (
    <div className="modal-backdrop practitioner-removal-backdrop" onClick={() => { if (!removingAluno) setPendingRemocaoAluno(null); }}>
          <section className={`practitioner-removal-modal ${pendingRemocaoAluno.step === "trajectory" ? "trajectory-step" : "initial-step"}`} role="alertdialog" aria-modal="true" aria-labelledby="practitioner-removal-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação de remoção" disabled={removingAluno} onClick={() => setPendingRemocaoAluno(null)}>×</button>
            {pendingRemocaoAluno.step === "initial" ? <>
              <div className={`practitioner-removal-icon ${pendingRemocaoAluno.action === "quarantine" ? "quarantine" : ""}`} aria-hidden="true">{pendingRemocaoAluno.action === "quarantine" ? "▣" : "!"}</div>
              <p className="eyebrow">{pendingRemocaoAluno.action === "quarantine" ? "CONFIRMAÇÃO DE QUARENTENA" : "PRIMEIRA CONFIRMAÇÃO DEFINITIVA"}</p>
              <h2 id="practitioner-removal-title">{pendingRemocaoAluno.action === "quarantine" ? `Enviar ${pendingAlunoRemocao.name} para a quarentena?` : `Excluir ${pendingAlunoRemocao.name} definitivamente?`}</h2>
              <p className="practitioner-removal-copy">{pendingRemocaoAluno.action === "quarantine" ? <>O perfil sairá das áreas de alunos e ficará guardado em segurança. <strong>Nenhum dado será apagado.</strong></> : <>Você iniciou a exclusão permanente deste perfil. <strong>Nada será apagado nesta etapa.</strong></>}</p>
              <div className="practitioner-removal-safety"><span>◇</span><div><strong>Próximo passo: revisar a trajetória</strong><small>{pendingRemocaoAluno.action === "quarantine" ? "Você verá o resumo antes de confirmar o envio para a quarentena." : "Você verá todos os dados antes da última confirmação definitiva."}</small></div></div>
              <div className="practitioner-removal-actions"><button type="button" className="secondary" onClick={() => setPendingRemocaoAluno(null)}>Cancelar</button><button type="button" className="removal-review-button" onClick={reviewRemocaoAluno}>{pendingRemocaoAluno.action === "quarantine" ? "Sim, revisar quarentena" : "Sim, revisar exclusão"}</button></div>
            </> : <>
              <p className="eyebrow">{pendingRemocaoAluno.action === "quarantine" ? "REVISÃO ANTES DA QUARENTENA" : "SEGUNDA E ÚLTIMA CONFIRMAÇÃO"}</p>
              <h2 id="practitioner-removal-title">Trajetória de {pendingAlunoRemocao.name}</h2>
              <p className="practitioner-removal-copy">{pendingRemocaoAluno.action === "quarantine" ? "Confira o resumo antes de ocultar o praticante e preservar sua trajetória na quarentena." : "Confira o resumo antes de apagar o praticante e toda a sua trajetória definitivamente."}</p>
              <div className="trajectory-identity"><GameAvatar className={pendingAlunoRemocao.className} genero={pendingAlunoRemocao.avatarGender} level={pendingAlunoRemocao.level} size="small" /><div><span>{pendingAlunoRemocao.quarantined ? "EM QUARENTENA" : pendingAlunoRemocao.active ? "PRATICANTE ATIVO" : "PRATICANTE DESATIVADO"}</span><strong>{pendingAlunoRemocao.name}</strong><small>{pendingAlunoRemocao.className} · Nível {pendingAlunoRemocao.level} · Avatar {avatarStageForNivel(pendingAlunoRemocao.level)}/{avatarStages.length}</small>{pendingAlunoRemocao.birthDate && <em>Nascimento: {new Date(`${pendingAlunoRemocao.birthDate}T12:00:00`).toLocaleDateString("pt-BR")}</em>}</div></div>
              <div className="trajectory-summary-grid">
                <article><strong>{pendingRemocaoTrajectory.workouts}</strong><small>treinos realizados</small></article>
                <article><strong>{pendingRemocaoTrajectory.xp.toLocaleString("pt-BR")}</strong><small>XP acumulado</small></article>
                <article><strong>{pendingRemocaoTrajectory.records}</strong><small>registros salvos</small></article>
                <article><strong>{pendingRemocaoTrajectory.completedSessions}{pendingRemocaoTrajectory.prescribedSessions ? `/${pendingRemocaoTrajectory.prescribedSessions}` : ""}</strong><small>sessões do ciclo</small></article>
              </div>
              <div className="trajectory-period"><div><small>Primeiro treino</small><strong>{pendingRemocaoTrajectory.firstTraining ? new Date(`${pendingRemocaoTrajectory.firstTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div><span>→</span><div><small>Último treino</small><strong>{pendingRemocaoTrajectory.lastTraining ? new Date(`${pendingRemocaoTrajectory.lastTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div></div>
              <div className={`practitioner-removal-warning ${pendingRemocaoAluno.action === "quarantine" ? "quarantine-preserve" : ""}`}><span>{pendingRemocaoAluno.action === "quarantine" ? "▣" : "!"}</span><p>{pendingRemocaoAluno.action === "quarantine" ? <><strong>Todos os dados serão preservados.</strong> O perfil ficará oculto da seleção, do ranking e das prescrições, mas poderá ser restaurado pela Quarentena.</> : <><strong>Esta ação não poderá ser desfeita.</strong> O perfil e todos os seus dados associados serão apagados.</>}</p></div>
              {pendingRemocaoAluno.action === "permanent" && <><label className="confirmation-word">Digite excluir para confirmar<input value={alunoDeleteConfirmation} onChange={event=>{ setAlunoDeleteConfirmation(event.target.value); setRemocaoAlunoError(""); }} /></label>{remocaoAlunoError && <p className="field-error" role="alert">{remocaoAlunoError}</p>}</>}
              <div className="practitioner-removal-actions"><button type="button" className="secondary" disabled={removingAluno} onClick={() => setPendingRemocaoAluno({...pendingRemocaoAluno, step:"initial"})}>Voltar</button><button type="button" className={pendingRemocaoAluno.action === "quarantine" ? "quarantine-practitioner-final" : "remove-practitioner-final"} disabled={removingAluno || (pendingRemocaoAluno.action === "permanent" && !matchesPermanentDeleteConfirmation(alunoDeleteConfirmation))} onClick={() => void confirmRemocaoAluno()}>{removingAluno ? pendingRemocaoAluno.action === "quarantine" ? "Enviando…" : "Removendo dados…" : pendingRemocaoAluno.action === "quarantine" ? "Enviar para a quarentena" : "Remover definitivamente"}</button></div>
            </>}
          </section>
        </div>
  );
}
