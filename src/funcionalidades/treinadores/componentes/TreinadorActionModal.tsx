"use client";

import { treinadorAvatarPath } from "../../gamificacao/catalogo-avatares-equipe.mjs";
import { alunoLinkLabel, alunosGuardadosDoProfessor } from "../perfis-treinador.mjs";
import { matchesPermanentDeleteConfirmation } from "../../treinos/operacoes-treino.mjs";
import type { AppController } from "../../../app/hooks/use-app-controller";

import { assetUrl } from "../../../compartilhado/utilitarios/asset-url";
import { rotuloCargoExibicao } from "../../../compartilhado/utilitarios/rotulos-exibicao.mjs";
// Confirmação em duas etapas para quarentena, restauração ou exclusão de um Treinador.
export function TreinadorActionModal({ ctx }: { ctx: AppController }) {
  const {
    confirmTreinadorAction,
    pendingTreinador,
    pendingTreinadorAction,
    setPendingTreinadorAction,
    setTreinadorDeleteConfirmation,
    treinadorActionBusy,
    treinadorDeleteConfirmation,
  } = ctx;
  if (!(pendingTreinadorAction && pendingTreinador)) return null;
  return (
    <div className="modal-backdrop" onClick={() => { if (!treinadorActionBusy) setPendingTreinadorAction(null); }}>
          <section className="library-exercise-modal library-exercise-confirm teacher-action-modal" role="alertdialog" aria-modal="true" aria-labelledby="teacher-action-title" onClick={event => event.stopPropagation()}>
            <p className="eyebrow">{pendingTreinadorAction.action === "quarantine" ? pendingTreinadorAction.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "REVISÃO PARA OCULTAR" : pendingTreinadorAction.action === "restore" ? "RESTAURAR ACESSO" : pendingTreinadorAction.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "AÇÃO IRREVERSÍVEL"}</p>
            <h2 id="teacher-action-title">{pendingTreinadorAction.action === "quarantine" ? pendingTreinadorAction.step === "initial" ? `Enviar ${pendingTreinador.name} para os ocultos?` : `Confirmar ocultação de ${pendingTreinador.name}?` : pendingTreinadorAction.action === "restore" ? `Restaurar ${pendingTreinador.name}?` : pendingTreinadorAction.step === "initial" ? `Excluir ${pendingTreinador.name} definitivamente?` : `Esta ação não poderá ser desfeita`}</h2>
            <div className="teacher-action-identity"><img src={assetUrl(treinadorAvatarPath(pendingTreinador.avatarSrc))} alt="" /><div><strong>{pendingTreinador.name}</strong><small>{rotuloCargoExibicao(pendingTreinador.roleLabel)}</small><span>{pendingTreinador.quarantined ? alunoLinkLabel(alunosGuardadosDoProfessor(pendingTreinador).length, true) : alunoLinkLabel(pendingTreinador.practitionerIds.length)}</span></div></div>
            <p>{pendingTreinadorAction.action === "quarantine" ? pendingTreinadorAction.step === "initial" ? "Este perfil perderá o acesso imediatamente e sairá da lista de treinadores, mas poderá ser restaurado depois." : "Nome, apresentação, avatar, PIN e referências históricas serão preservados. A lista de alunos do treinador fica guardada: ao restaurar, voltam os alunos que ainda estiverem sem outro treinador." : pendingTreinadorAction.action === "restore" ? "Voltam a ficar vinculados ao treinador os alunos guardados que ainda estiverem sem outro treinador." : pendingTreinadorAction.step === "initial" ? "A exclusão permanente só pode ser concluída aqui. Os vínculos do perfil serão eliminados, mas os históricos dos alunos permanecerão intactos." : "O perfil e seu acesso não poderão ser restaurados. Históricos, treinos, prescrições, ciclos, cargas e frequência dos alunos serão preservados."}</p>
            {pendingTreinadorAction.action === "permanent" && pendingTreinadorAction.step === "final" && <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={treinadorDeleteConfirmation} onChange={event => setTreinadorDeleteConfirmation(event.target.value)} /></label>}
            <div className="library-exercise-actions"><button type="button" className="secondary" disabled={treinadorActionBusy} onClick={() => { setPendingTreinadorAction(null); setTreinadorDeleteConfirmation(""); }}>Cancelar</button>{pendingTreinadorAction.action === "restore" ? <button type="button" className="primary" disabled={treinadorActionBusy} onClick={confirmTreinadorAction}>{treinadorActionBusy ? "Restaurando…" : "Confirmar restauração"}</button> : pendingTreinadorAction.step === "initial" ? <button type="button" className="primary" onClick={() => setPendingTreinadorAction({...pendingTreinadorAction,step:"final"})}>Continuar</button> : <button type="button" className="remove-confirm-button" disabled={treinadorActionBusy || (pendingTreinadorAction.action === "permanent" && !matchesPermanentDeleteConfirmation(treinadorDeleteConfirmation))} onClick={confirmTreinadorAction}>{treinadorActionBusy ? "Processando…" : pendingTreinadorAction.action === "quarantine" ? "Enviar para os ocultos" : "Excluir definitivamente"}</button>}</div>
          </section>
        </div>
  );
}
