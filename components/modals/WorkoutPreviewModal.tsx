"use client";

import { prescricaoExercicioSummary, formatPrescricaoExercicio } from "../../app/exercise-prescription.mjs";
import { normalizeNivelTreino, nivelTreinoMeta } from "../../app/workout-tiers.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Prévia somente leitura de um treino da biblioteca.
export function TreinoPreviewModal({ ctx }: { ctx: AppController }) {
  const {
    previewCloseRef,
    previewTreino,
    setPreviewTreino,
  } = ctx;
  if (!(previewTreino)) return null;
  return (
    <div className="modal-backdrop workout-preview-backdrop" onClick={() => setPreviewTreino(null)}>
          <section className="workout-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="workout-preview-title" onClick={event => event.stopPropagation()}>
            <button ref={previewCloseRef} type="button" className="modal-close" aria-label="Fechar visualização do treino" onClick={() => setPreviewTreino(null)}>×</button>
            <p className="eyebrow">Visualização do treino</p>
            <h2 id="workout-preview-title">{previewTreino.name}</h2>
            <small className="workout-preview-summary">{nivelTreinoMeta(normalizeNivelTreino(previewTreino.tier)).label} · {previewTreino.blocks.length} {previewTreino.blocks.length === 1 ? "bloco" : "blocos"}</small>
            <div className="workout-preview-blocks">{previewTreino.blocks.map((bloco, blocoIndex) => (
              <article key={bloco.id}>
                <header><span>{String(blocoIndex + 1).padStart(2, "0")}</span><div><strong>{bloco.name}</strong><small>{bloco.rounds} {bloco.rounds === 1 ? "volta" : "voltas"}</small></div></header>
                <ol>{bloco.exercises.map(exercicio => (
                  <li key={exercicio.id}>
                    <strong>{exercicio.name}</strong>
                    <dl>
                      <div><dt>Prescrição</dt><dd>{formatPrescricaoExercicio(exercicio) || "Não informado"}</dd></div>
                      <div><dt>Configuração</dt><dd>{prescricaoExercicioSummary(exercicio)}</dd></div>
                    </dl>
                  </li>
                ))}</ol>
              </article>
            ))}</div>
          </section>
        </div>
  );
}
