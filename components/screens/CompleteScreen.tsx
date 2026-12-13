"use client";

import { useEffect, useState } from "react";
import { GameAvatar } from "../shared/GameAvatar";
import type { AppController } from "../../app/hooks/use-app-controller";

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
export function CompleteScreen({ ctx }: { ctx: AppController }) {
  const {
    advanceWorkoutCompletion,
    completionAchievementItems,
    completionPhase,
    isPractitionerTab,
    lastCompletedWorkout,
    lastXpReward,
    levelXpTarget,
    student,
    xpProgress,
    xpView,
  } = ctx;
  const shown = useCountUp(lastXpReward.total);
  return (
    <section className="complete-screen gr-complete page-enter" aria-labelledby="complete-title">
          <div className="gr-complete-medal" aria-hidden="true"><GameAvatar classId={"classId" in student ? student.classId : undefined} className={student.className} gender={student.avatarGender} level={student.level} size="hero" /></div>
          <p className="gr-chip ok state">Quest concluída</p>
          <h1 id="complete-title" className="gr-complete-title">O trabalho foi feito.</h1>
          <p className="gr-mute">{lastCompletedWorkout} foi concluído com sucesso.</p>
          <div className="reward gr-panel">
            <strong className="gr-complete-xp" aria-hidden="true">+{shown.toLocaleString("pt-BR")} XP</strong>
            <span className="gr-sr-only">Recompensa: +{lastXpReward.total.toLocaleString("pt-BR")} XP</span>
            <span className="gr-mute">{lastXpReward.achievements>0?`Treino: +${lastXpReward.workout.toLocaleString("pt-BR")} XP · Conquistas: +${lastXpReward.achievements.toLocaleString("pt-BR")} XP`:`Treino concluído: +${lastXpReward.workout.toLocaleString("pt-BR")} XP`}</span>
            {!xpView.isMaxLevel && levelXpTarget ? <div className="gr-complete-level">
              <div className="gr-complete-level-line"><span>Nível {student.level}</span><span><b>{xpView.xp.toLocaleString("pt-BR")}</b> / {levelXpTarget.toLocaleString("pt-BR")} XP</span></div>
              <div className="gr-bar" role="progressbar" aria-label="Experiência no nível atual" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xpProgress)}><i style={{width:`${xpProgress}%`}} /></div>
            </div> : null}
          </div>
          {completionPhase==="summary"&&<button className="primary" onClick={advanceWorkoutCompletion}>{completionAchievementItems.length>0?"Ver conquistas":isPractitionerTab?"Fechar treino":"Voltar à seleção de personagens"}</button>}
        </section>
  );
}
