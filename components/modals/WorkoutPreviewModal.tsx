"use client";

import { exercisePrescriptionSummary, formatExercisePrescription } from "../../app/exercise-prescription.mjs";
import { normalizeWorkoutTier, workoutTierMeta } from "../../app/workout-tiers.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Prévia somente leitura de um treino da biblioteca.
export function WorkoutPreviewModal({ ctx }: { ctx: AppController }) {
  const {
    previewCloseRef,
    previewWorkout,
    setPreviewWorkout,
  } = ctx;
  if (!(previewWorkout)) return null;
  return (
    <div className="modal-backdrop workout-preview-backdrop" onClick={() => setPreviewWorkout(null)}>
          <section className="workout-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="workout-preview-title" onClick={event => event.stopPropagation()}>
            <button ref={previewCloseRef} type="button" className="modal-close" aria-label="Fechar visualização do treino" onClick={() => setPreviewWorkout(null)}>×</button>
            <p className="eyebrow">VISUALIZAÇÃO DO TREINO</p>
            <h2 id="workout-preview-title">{previewWorkout.name}</h2>
            <small className="workout-preview-summary">{workoutTierMeta(normalizeWorkoutTier(previewWorkout.tier)).label} · {previewWorkout.blocks.length} {previewWorkout.blocks.length === 1 ? "bloco" : "blocos"}</small>
            <div className="workout-preview-blocks">{previewWorkout.blocks.map((block, blockIndex) => (
              <article key={block.id}>
                <header><span>{String(blockIndex + 1).padStart(2, "0")}</span><div><strong>{block.name}</strong><small>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</small></div></header>
                <ol>{block.exercises.map(exercise => (
                  <li key={exercise.id}>
                    <strong>{exercise.name}</strong>
                    <dl>
                      <div><dt>Prescrição</dt><dd>{formatExercisePrescription(exercise) || "Não informado"}</dd></div>
                      <div><dt>Configuração</dt><dd>{exercisePrescriptionSummary(exercise)}</dd></div>
                    </dl>
                  </li>
                ))}</ol>
              </article>
            ))}</div>
          </section>
        </div>
  );
}
