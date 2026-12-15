"use client";

import type { AppController } from "../../../app/hooks/use-app-controller";

// Janela "Finalizar treino": confirma a conclusão e pergunta sobre café e chá antes de registrar.
export function ConclusaoTreinoConfirmationModal({ ctx }: { ctx: AppController }) {
  const {
    abandonTreino,
    conclusaoBloco,
    completeTreino,
    completedBlocos,
    completedTreinoSessions,
    currentBlocos,
    currentTreinoSession,
    hadCafe,
    hadCha,
    tela,
    setHadCafe,
    setHadCha,
    setShowConclusaoTreinoConfirmation,
    showConclusaoTreinoConfirmation,
    conclusaoTreinoSubmitting,
  } = ctx;
  if (!(showConclusaoTreinoConfirmation && tela === "workout")) return null;
  return (
    <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !conclusaoTreinoSubmitting && !completedTreinoSessions.current.has(currentTreinoSession.executionId)) setShowConclusaoTreinoConfirmation(false); }}>
        <section className="library-exercise-modal library-exercise-confirm workout-completion-confirmation" role="dialog" aria-modal="true" aria-labelledby="workout-completion-title" onKeyDown={event => { if (event.key === "Escape" && !conclusaoTreinoSubmitting && !completedTreinoSessions.current.has(currentTreinoSession.executionId)) setShowConclusaoTreinoConfirmation(false); }}>
          {conclusaoBloco.kind === "empty" ? <>
            <h2 id="workout-completion-title">Nenhum bloco concluído</h2>
            <p>Este treino não pode ser concluído sem ao menos um bloco. Volte à execução ou abandone somente esta sessão.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" autoFocus onClick={() => setShowConclusaoTreinoConfirmation(false)}>Voltar ao treino</button><button type="button" className="remove-confirm-button" onClick={() => { if (window.confirm("Abandonar esta sessão sem registrar treino, pontos ou frequência?")) abandonTreino(); }}>Abandonar treino</button></div>
          </> : <>
            <h2 id="workout-completion-title">{conclusaoBloco.kind === "partial" ? "Encerrar treino parcial?" : "Concluir treino?"}</h2>
            {conclusaoBloco.kind === "partial" && <div className="partial-completion-review"><strong>{completedBlocos} de {currentBlocos.length} blocos concluídos</strong><dl><dt>Concluídos</dt><dd>{conclusaoBloco.completedBlocks.map(bloco => bloco.name).join(", ")}</dd><dt>Não concluídos</dt><dd>{conclusaoBloco.incompleteBlocks.map(bloco => bloco.name).join(", ")}</dd></dl><p>Somente os blocos concluídos contarão para métricas, cargas e conquistas de grupo. O treino continuará contando para 900 pontos, frequência e avanço da prescrição.</p></div>}
            <p>Registro opcional. Marque o que acompanhou este treino.</p>
            <label className="workout-beverage-option"><input type="checkbox" checked={hadCafe} disabled={conclusaoTreinoSubmitting} onChange={event => setHadCafe(event.target.checked)} /> Tomei caf&eacute;</label>
            <label className="workout-beverage-option"><input type="checkbox" checked={hadCha} disabled={conclusaoTreinoSubmitting} onChange={event => setHadCha(event.target.checked)} /> Tomei ch&aacute;</label>
            <div className="library-exercise-actions"><button type="button" className="secondary" autoFocus={conclusaoBloco.kind === "partial"} disabled={conclusaoTreinoSubmitting} onClick={() => setShowConclusaoTreinoConfirmation(false)}>{conclusaoBloco.kind === "partial" ? "Voltar ao treino" : "Cancelar"}</button><button type="button" className="primary" autoFocus={conclusaoBloco.kind === "complete"} disabled={conclusaoTreinoSubmitting} onClick={() => void completeTreino()}>{conclusaoBloco.kind === "partial" ? "Encerrar treino mesmo assim" : "Confirmar conclusão"}</button></div>
          </>}
        </section>
      </div>
  );
}
