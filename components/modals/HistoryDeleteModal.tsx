"use client";

import { matchesPermanentDeleteConfirmation } from "../../app/workout-operations.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Janela de confirmação para apagar um registro do histórico de treinos.
export function HistoryDeleteModal({ ctx }: { ctx: AppController }) {
  const {
    closeHistoryDeleteModal,
    deleteWorkoutHistoryEntry,
    historyDeleteBusy,
    historyDeleteConfirmation,
    historyDeleteStep,
    pendingHistoryEntry,
    setHistoryDeleteConfirmation,
    setHistoryDeleteStep,
  } = ctx;
  if (!(pendingHistoryEntry)) return null;
  return (
    <div className="modal-backdrop history-delete-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeHistoryDeleteModal(); }} onKeyDown={event=>{if(event.key==="Escape")closeHistoryDeleteModal()}}>
          <section className="history-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="history-delete-title">
            <p className="eyebrow">{historyDeleteStep === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "EXCLUSÃO PERMANENTE"}</p>
            <h2 id="history-delete-title">{historyDeleteStep === "initial" ? "Excluir este registro?" : "Confirme a exclusão definitiva"}</h2>
            <div className="history-delete-identity"><time dateTime={pendingHistoryEntry.date}>{new Date(`${pendingHistoryEntry.date}T12:00:00`).toLocaleDateString("pt-BR")}</time><strong>{pendingHistoryEntry.letter} · {pendingHistoryEntry.workoutName}</strong></div>
            <p>{historyDeleteStep === "initial" ? "O snapshot desta sessão será excluído permanentemente. XP, frequência, ciclo, próximo treino e cargas consolidadas seguem a regra atual e não serão recalculados." : "Esta ação não possui quarentena e não poderá ser desfeita. Digite excluir para liberar o botão final."}</p>
            {historyDeleteStep === "final" && <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={historyDeleteConfirmation} onChange={event => setHistoryDeleteConfirmation(event.target.value)} /></label>}
            <div className="library-exercise-actions"><button type="button" className="secondary" disabled={historyDeleteBusy} onClick={closeHistoryDeleteModal}>Cancelar</button>{historyDeleteStep === "initial" ? <button type="button" className="primary" onClick={() => setHistoryDeleteStep("final")}>Continuar</button> : <button type="button" className="history-delete-confirm" disabled={historyDeleteBusy || !matchesPermanentDeleteConfirmation(historyDeleteConfirmation)} onClick={() => void deleteWorkoutHistoryEntry(pendingHistoryEntry)}>{historyDeleteBusy ? "Excluindo…" : "Excluir definitivamente"}</button>}</div>
          </section>
        </div>
  );
}
