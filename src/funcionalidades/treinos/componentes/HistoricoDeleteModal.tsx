"use client";

import { matchesPermanentDeleteConfirmation } from "../operacoes-treino.mjs";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Janela de confirmação para apagar um registro do histórico de treinos.
export function HistoricoDeleteModal({ ctx }: { ctx: AppController }) {
  const {
    closeHistoricoDeleteModal,
    deleteHistoricoTreinosEntry,
    historicoDeleteBusy,
    historicoDeleteConfirmation,
    historicoDeleteStep,
    pendingHistoricoEntry,
    setHistoricoDeleteConfirmation,
    setHistoricoDeleteStep,
  } = ctx;
  if (!(pendingHistoricoEntry)) return null;
  return (
    <div className="modal-backdrop history-delete-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeHistoricoDeleteModal(); }} onKeyDown={event=>{if(event.key==="Escape")closeHistoricoDeleteModal()}}>
          <section className="history-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="history-delete-title">
            <p className="eyebrow">{historicoDeleteStep === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "EXCLUSÃO PERMANENTE"}</p>
            <h2 id="history-delete-title">{historicoDeleteStep === "initial" ? "Excluir este registro?" : "Confirme a exclusão definitiva"}</h2>
            <div className="history-delete-identity"><time dateTime={pendingHistoricoEntry.date}>{new Date(`${pendingHistoricoEntry.date}T12:00:00`).toLocaleDateString("pt-BR")}</time><strong>{pendingHistoricoEntry.letter} · {pendingHistoricoEntry.workoutName}</strong></div>
            <p>{historicoDeleteStep === "initial" ? "O registro desta sessão será excluído permanentemente. Pontos, frequência, ciclo, próximo treino e cargas consolidadas seguem a regra atual e não serão recalculados." : "Esta ação não passa pelos ocultos e não poderá ser desfeita. Digite excluir para liberar o botão final."}</p>
            {historicoDeleteStep === "final" && <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={historicoDeleteConfirmation} onChange={event => setHistoricoDeleteConfirmation(event.target.value)} /></label>}
            <div className="library-exercise-actions"><button type="button" className="secondary" disabled={historicoDeleteBusy} onClick={closeHistoricoDeleteModal}>Cancelar</button>{historicoDeleteStep === "initial" ? <button type="button" className="primary" onClick={() => setHistoricoDeleteStep("final")}>Continuar</button> : <button type="button" className="history-delete-confirm" disabled={historicoDeleteBusy || !matchesPermanentDeleteConfirmation(historicoDeleteConfirmation)} onClick={() => void deleteHistoricoTreinosEntry(pendingHistoricoEntry)}>{historicoDeleteBusy ? "Excluindo…" : "Excluir definitivamente"}</button>}</div>
          </section>
        </div>
  );
}
