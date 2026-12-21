"use client";

import type { AppController } from "../../../app/hooks/use-app-controller";
import { FRASE_APAGAR_SEM_REGISTRO, fraseApagarSemRegistroConfere } from "../apagar-aluno-sem-registro.mjs";

// Confirmação por frase digitada para apagar um aluno que nunca concluiu treino, sem deixar "Aluno removido" (só administrador).
export function ApagarSemRegistroModal({ ctx }: { ctx: AppController }) {
  const { pendingApagarSemRegistro, adminAlunos, apagarSemRegistroFrase, setApagarSemRegistroFrase, apagarSemRegistroErro, apagandoSemRegistro, cancelApagarSemRegistro, confirmApagarSemRegistro } = ctx;
  const aluno = pendingApagarSemRegistro ? adminAlunos.find(item => item.id === pendingApagarSemRegistro) : null;
  if (!pendingApagarSemRegistro || !aluno) return null;
  return (
    <div className="modal-backdrop practitioner-removal-backdrop" onClick={cancelApagarSemRegistro}>
      <section className="practitioner-removal-modal initial-step" role="alertdialog" aria-modal="true" aria-labelledby="apagar-sem-registro-title" onClick={event => event.stopPropagation()}>
        <button type="button" className="modal-close" aria-label="Fechar confirmação" disabled={apagandoSemRegistro} onClick={cancelApagarSemRegistro}>×</button>
        <div className="practitioner-removal-icon" aria-hidden="true">!</div>
        <p className="eyebrow">AÇÃO DEFINITIVA</p>
        <h2 id="apagar-sem-registro-title">Apagar {aluno.name} sem deixar registro?</h2>
        <p className="practitioner-removal-copy">Este aluno nunca concluiu um treino. Saem o cadastro, o plano, a frequência, as cargas, as trocas de exercício, os pontos e as conquistas dele. <strong>Não fica “Aluno removido” e não dá para desfazer.</strong></p>
        <label className="confirmation-word">Digite <strong>{FRASE_APAGAR_SEM_REGISTRO}</strong> para confirmar<input autoFocus value={apagarSemRegistroFrase} onChange={event => setApagarSemRegistroFrase(event.target.value)} /></label>
        {apagarSemRegistroErro && <p className="field-error" role="alert">{apagarSemRegistroErro}</p>}
        <div className="practitioner-removal-actions">
          <button type="button" className="secondary" disabled={apagandoSemRegistro} onClick={cancelApagarSemRegistro}>Cancelar</button>
          <button type="button" className="remove-practitioner-final apagar-sem-registro-final" disabled={apagandoSemRegistro || !fraseApagarSemRegistroConfere(apagarSemRegistroFrase)} onClick={() => void confirmApagarSemRegistro()}>Apagar sem deixar registro</button>
        </div>
      </section>
    </div>
  );
}
