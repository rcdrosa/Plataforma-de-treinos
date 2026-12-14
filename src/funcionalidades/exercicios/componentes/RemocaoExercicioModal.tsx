"use client";

import type { AppController } from "../../../app/hooks/use-app-controller";

// Janela de confirmação para enviar um exercício à quarentena.
export function RemocaoExercicioModal({ ctx }: { ctx: AppController }) {
  const {
    confirmRemocaoExercicio,
    pendingRemocaoExercicio,
    setPendingRemocaoExercicio,
  } = ctx;
  if (!(pendingRemocaoExercicio)) return null;
  return (
    <div className="modal-backdrop library-exercise-backdrop" onClick={() => setPendingRemocaoExercicio(null)}>
          <section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true" aria-labelledby="library-exercise-remove-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação" onClick={() => setPendingRemocaoExercicio(null)}>×</button>
            <div className="library-confirm-icon" aria-hidden="true">!</div>
            <p className="eyebrow">Confirmação necessária</p>
            <h2 id="library-exercise-remove-title">Enviar para a quarentena?</h2>
            <p><strong>{pendingRemocaoExercicio.name}</strong> deixará de aparecer para novas montagens. ID, dados, cargas, treinos e históricos existentes serão preservados.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setPendingRemocaoExercicio(null)}>Cancelar</button><button type="button" className="remove-confirm-button" onClick={confirmRemocaoExercicio}>Enviar para a quarentena</button></div>
          </section>
        </div>
  );
}
