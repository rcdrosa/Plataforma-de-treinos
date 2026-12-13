"use client";

import { GameAvatar, avatarStageForLevel } from "../shared/GameAvatar";
import { matchesPermanentDeleteConfirmation } from "../../app/workout-operations.mjs";
import { avatarStages } from "../../lib/seed-data";
import type { AppController } from "../../app/hooks/use-app-controller";

// Confirmação para remover um praticante (mostra a trajetória que será afetada).
export function PractitionerRemovalModal({ ctx }: { ctx: AppController }) {
  const {
    confirmPractitionerRemoval,
    pendingPractitionerRemoval,
    pendingRemovalStudent,
    pendingRemovalTrajectory,
    practitionerDeleteConfirmation,
    practitionerRemovalError,
    removingPractitioner,
    reviewPractitionerRemoval,
    setPendingPractitionerRemoval,
    setPractitionerDeleteConfirmation,
    setPractitionerRemovalError,
  } = ctx;
  if (!(pendingPractitionerRemoval && pendingRemovalStudent && pendingRemovalTrajectory)) return null;
  return (
    <div className="modal-backdrop practitioner-removal-backdrop" onClick={() => { if (!removingPractitioner) setPendingPractitionerRemoval(null); }}>
          <section className={`practitioner-removal-modal ${pendingPractitionerRemoval.step === "trajectory" ? "trajectory-step" : "initial-step"}`} role="alertdialog" aria-modal="true" aria-labelledby="practitioner-removal-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação de remoção" disabled={removingPractitioner} onClick={() => setPendingPractitionerRemoval(null)}>×</button>
            {pendingPractitionerRemoval.step === "initial" ? <>
              <div className={`practitioner-removal-icon ${pendingPractitionerRemoval.action === "quarantine" ? "quarantine" : ""}`} aria-hidden="true">{pendingPractitionerRemoval.action === "quarantine" ? "▣" : "!"}</div>
              <p className="eyebrow">{pendingPractitionerRemoval.action === "quarantine" ? "CONFIRMAÇÃO DE QUARENTENA" : "PRIMEIRA CONFIRMAÇÃO DEFINITIVA"}</p>
              <h2 id="practitioner-removal-title">{pendingPractitionerRemoval.action === "quarantine" ? `Enviar ${pendingRemovalStudent.name} para a quarentena?` : `Excluir ${pendingRemovalStudent.name} definitivamente?`}</h2>
              <p className="practitioner-removal-copy">{pendingPractitionerRemoval.action === "quarantine" ? <>O perfil sairá das áreas de alunos e ficará guardado em segurança. <strong>Nenhum dado será apagado.</strong></> : <>Você iniciou a exclusão permanente deste perfil. <strong>Nada será apagado nesta etapa.</strong></>}</p>
              <div className="practitioner-removal-safety"><span>◇</span><div><strong>Próximo passo: revisar a trajetória</strong><small>{pendingPractitionerRemoval.action === "quarantine" ? "Você verá o resumo antes de confirmar o envio para a quarentena." : "Você verá todos os dados antes da última confirmação definitiva."}</small></div></div>
              <div className="practitioner-removal-actions"><button type="button" className="secondary" onClick={() => setPendingPractitionerRemoval(null)}>Cancelar</button><button type="button" className="removal-review-button" onClick={reviewPractitionerRemoval}>{pendingPractitionerRemoval.action === "quarantine" ? "Sim, revisar quarentena" : "Sim, revisar exclusão"}</button></div>
            </> : <>
              <p className="eyebrow">{pendingPractitionerRemoval.action === "quarantine" ? "REVISÃO ANTES DA QUARENTENA" : "SEGUNDA E ÚLTIMA CONFIRMAÇÃO"}</p>
              <h2 id="practitioner-removal-title">Trajetória de {pendingRemovalStudent.name}</h2>
              <p className="practitioner-removal-copy">{pendingPractitionerRemoval.action === "quarantine" ? "Confira o resumo antes de ocultar o praticante e preservar sua trajetória na quarentena." : "Confira o resumo antes de apagar o praticante e toda a sua trajetória definitivamente."}</p>
              <div className="trajectory-identity"><GameAvatar className={pendingRemovalStudent.className} gender={pendingRemovalStudent.avatarGender} level={pendingRemovalStudent.level} size="small" /><div><span>{pendingRemovalStudent.quarantined ? "EM QUARENTENA" : pendingRemovalStudent.active ? "PRATICANTE ATIVO" : "PRATICANTE DESATIVADO"}</span><strong>{pendingRemovalStudent.name}</strong><small>{pendingRemovalStudent.className} · Nível {pendingRemovalStudent.level} · Avatar {avatarStageForLevel(pendingRemovalStudent.level)}/{avatarStages.length}</small>{pendingRemovalStudent.birthDate && <em>Nascimento: {new Date(`${pendingRemovalStudent.birthDate}T12:00:00`).toLocaleDateString("pt-BR")}</em>}</div></div>
              <div className="trajectory-summary-grid">
                <article><strong>{pendingRemovalTrajectory.workouts}</strong><small>treinos realizados</small></article>
                <article><strong>{pendingRemovalTrajectory.xp.toLocaleString("pt-BR")}</strong><small>XP acumulado</small></article>
                <article><strong>{pendingRemovalTrajectory.records}</strong><small>registros salvos</small></article>
                <article><strong>{pendingRemovalTrajectory.completedSessions}{pendingRemovalTrajectory.prescribedSessions ? `/${pendingRemovalTrajectory.prescribedSessions}` : ""}</strong><small>sessões do ciclo</small></article>
              </div>
              <div className="trajectory-period"><div><small>Primeiro treino</small><strong>{pendingRemovalTrajectory.firstTraining ? new Date(`${pendingRemovalTrajectory.firstTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div><span>→</span><div><small>Último treino</small><strong>{pendingRemovalTrajectory.lastTraining ? new Date(`${pendingRemovalTrajectory.lastTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div></div>
              <div className={`practitioner-removal-warning ${pendingPractitionerRemoval.action === "quarantine" ? "quarantine-preserve" : ""}`}><span>{pendingPractitionerRemoval.action === "quarantine" ? "▣" : "!"}</span><p>{pendingPractitionerRemoval.action === "quarantine" ? <><strong>Todos os dados serão preservados.</strong> O perfil ficará oculto da seleção, do ranking e das prescrições, mas poderá ser restaurado pela Quarentena.</> : <><strong>Esta ação não poderá ser desfeita.</strong> O perfil e todos os seus dados associados serão apagados.</>}</p></div>
              {pendingPractitionerRemoval.action === "permanent" && <><label className="confirmation-word">Digite excluir para confirmar<input value={practitionerDeleteConfirmation} onChange={event=>{ setPractitionerDeleteConfirmation(event.target.value); setPractitionerRemovalError(""); }} /></label>{practitionerRemovalError && <p className="field-error" role="alert">{practitionerRemovalError}</p>}</>}
              <div className="practitioner-removal-actions"><button type="button" className="secondary" disabled={removingPractitioner} onClick={() => setPendingPractitionerRemoval({...pendingPractitionerRemoval, step:"initial"})}>Voltar</button><button type="button" className={pendingPractitionerRemoval.action === "quarantine" ? "quarantine-practitioner-final" : "remove-practitioner-final"} disabled={removingPractitioner || (pendingPractitionerRemoval.action === "permanent" && !matchesPermanentDeleteConfirmation(practitionerDeleteConfirmation))} onClick={() => void confirmPractitionerRemoval()}>{removingPractitioner ? pendingPractitionerRemoval.action === "quarantine" ? "Enviando…" : "Removendo dados…" : pendingPractitionerRemoval.action === "quarantine" ? "Enviar para a quarentena" : "Remover definitivamente"}</button></div>
            </>}
          </section>
        </div>
  );
}
