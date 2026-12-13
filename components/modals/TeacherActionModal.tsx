"use client";

import { counselorAvatarPath } from "../../app/team-avatar-catalog.mjs";
import { practitionerLinkLabel } from "../../app/teacher-profiles.mjs";
import { matchesPermanentDeleteConfirmation } from "../../app/workout-operations.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

import { assetUrl } from "../../lib/asset-url";
// Confirmação em duas etapas para quarentena, restauração ou exclusão de um Conselheiro.
export function TeacherActionModal({ ctx }: { ctx: AppController }) {
  const {
    confirmTeacherAction,
    pendingTeacher,
    pendingTeacherAction,
    setPendingTeacherAction,
    setTeacherDeleteConfirmation,
    teacherActionBusy,
    teacherDeleteConfirmation,
  } = ctx;
  if (!(pendingTeacherAction && pendingTeacher)) return null;
  return (
    <div className="modal-backdrop" onClick={() => { if (!teacherActionBusy) setPendingTeacherAction(null); }}>
          <section className="library-exercise-modal library-exercise-confirm teacher-action-modal" role="alertdialog" aria-modal="true" aria-labelledby="teacher-action-title" onClick={event => event.stopPropagation()}>
            <p className="eyebrow">{pendingTeacherAction.action === "quarantine" ? pendingTeacherAction.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "REVISÃO DA QUARENTENA" : pendingTeacherAction.action === "restore" ? "RESTAURAR ACESSO" : pendingTeacherAction.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "AÇÃO IRREVERSÍVEL"}</p>
            <h2 id="teacher-action-title">{pendingTeacherAction.action === "quarantine" ? pendingTeacherAction.step === "initial" ? `Enviar ${pendingTeacher.name} para a quarentena?` : `Confirmar quarentena de ${pendingTeacher.name}?` : pendingTeacherAction.action === "restore" ? `Restaurar ${pendingTeacher.name}?` : pendingTeacherAction.step === "initial" ? `Excluir ${pendingTeacher.name} definitivamente?` : `Esta ação não poderá ser desfeita`}</h2>
            <div className="teacher-action-identity"><img src={assetUrl(counselorAvatarPath(pendingTeacher.avatarSrc))} alt="" /><div><strong>{pendingTeacher.name}</strong><small>{pendingTeacher.presentation}</small><span>{practitionerLinkLabel(pendingTeacher.practitionerIds.length)}</span></div></div>
            <p>{pendingTeacherAction.action === "quarantine" ? pendingTeacherAction.step === "initial" ? "Este perfil perderá o acesso imediatamente e sairá do Hall, mas poderá ser restaurado depois." : "Nome, apresentação, avatar, PIN e referências históricas serão preservados. Os vínculos serão encerrados." : pendingTeacherAction.action === "restore" ? "O cartão voltará ao Hall sem praticantes vinculados. Escolha os praticantes novamente após restaurar." : pendingTeacherAction.step === "initial" ? "A exclusão permanente só pode ser concluída aqui. Os vínculos do perfil serão eliminados, mas os históricos dos praticantes permanecerão intactos." : "O perfil e seu acesso não poderão ser restaurados. Históricos, treinos, prescrições, ciclos, cargas e frequência dos praticantes serão preservados."}</p>
            {pendingTeacherAction.action === "permanent" && pendingTeacherAction.step === "final" && <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={teacherDeleteConfirmation} onChange={event => setTeacherDeleteConfirmation(event.target.value)} /></label>}
            <div className="library-exercise-actions"><button type="button" className="secondary" disabled={teacherActionBusy} onClick={() => { setPendingTeacherAction(null); setTeacherDeleteConfirmation(""); }}>Cancelar</button>{pendingTeacherAction.action === "restore" ? <button type="button" className="primary" disabled={teacherActionBusy} onClick={confirmTeacherAction}>{teacherActionBusy ? "Restaurando…" : "Confirmar restauração"}</button> : pendingTeacherAction.step === "initial" ? <button type="button" className="primary" onClick={() => setPendingTeacherAction({...pendingTeacherAction,step:"final"})}>Continuar</button> : <button type="button" className="remove-confirm-button" disabled={teacherActionBusy || (pendingTeacherAction.action === "permanent" && !matchesPermanentDeleteConfirmation(teacherDeleteConfirmation))} onClick={confirmTeacherAction}>{teacherActionBusy ? "Processando…" : pendingTeacherAction.action === "quarantine" ? "Enviar para a quarentena" : "Excluir definitivamente"}</button>}</div>
          </section>
        </div>
  );
}
