"use client";

import { useEffect, useState } from "react";
import { GameAvatar } from "../../gamificacao/componentes/GameAvatar";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Conta de 0 até o valor em 600 ms (só visual). Com movimento reduzido, mostra o valor direto.
const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function useCountUp(target: number, duration = 600) {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return prefersReducedMotion() ? target : value;
}

// Tela de treino concluído: avatar grande, recompensa de XP e o botão de seguir (mesma ação de antes).
export function TelaTreinoConcluido({ ctx }: { ctx: AppController }) {
  const {
    advanceConclusaoTreino,
    avisoConquistas,
    conquistaConclusaoItems,
    conclusaoPhase,
    isAbaAluno,
    lastCompletedTreino,
    lastXpRecompensa,
    nivelXpTarget,
    student,
    xpProgress,
    xpView,
  } = ctx;
  const shown = useCountUp(lastXpRecompensa.total);
  return (
    <section className="complete-screen gr-complete page-enter" aria-labelledby="complete-title">
          <div className="gr-complete-medal" aria-hidden="true"><GameAvatar classId={"classId" in student ? student.classId : undefined} className={student.className} variante={"avatarVariant" in student ? student.avatarVariant : "a"} level={student.level} size="hero" /></div>
          <p className="gr-chip ok state">Treino concluído!</p>
          <h1 id="complete-title" className="gr-complete-title">Bom trabalho.</h1>
          <p className="gr-mute">{lastCompletedTreino} foi concluído com sucesso.</p>
          <div className="reward gr-panel">
            <strong className="gr-complete-xp" aria-hidden="true">+{shown.toLocaleString("pt-BR")} pontos</strong>
            <span className="gr-sr-only">Você ganhou {lastXpRecompensa.total.toLocaleString("pt-BR")} pontos</span>
            <span className="gr-mute">{lastXpRecompensa.achievements>0?`Treino: +${lastXpRecompensa.workout.toLocaleString("pt-BR")} pontos · Conquistas: +${lastXpRecompensa.achievements.toLocaleString("pt-BR")} pontos`:`Treino concluído: +${lastXpRecompensa.workout.toLocaleString("pt-BR")} pontos`}</span>
            {!xpView.isMaxLevel && nivelXpTarget ? <div className="gr-complete-level">
              <div className="gr-complete-level-line"><span>Nível {student.level}</span><span><b>{xpView.xp.toLocaleString("pt-BR")}</b> / {nivelXpTarget.toLocaleString("pt-BR")} pontos</span></div>
              <div className="gr-bar" role="progressbar" aria-label="Experiência no nível atual" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xpProgress)}><i style={{width:`${xpProgress}%`}} /></div>
            </div> : null}
          </div>
          {avisoConquistas?<p className="gr-mute complete-achievement-notice" role="status">{avisoConquistas}</p>:null}
          {conclusaoPhase==="summary"&&<button className="primary" onClick={advanceConclusaoTreino}>{conquistaConclusaoItems.length>0?"Ver conquistas":isAbaAluno?"Fechar treino":"Voltar à escolha de perfil"}</button>}
        </section>
  );
}
