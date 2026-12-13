"use client";

import type { AppController } from "../../app/hooks/use-app-controller";

// Tela de treino concluído.
export function CompleteScreen({ ctx }: { ctx: AppController }) {
  const {
    advanceWorkoutCompletion,
    completionAchievementItems,
    completionPhase,
    isPractitionerTab,
    lastCompletedWorkout,
    lastXpReward,
  } = ctx;
  return (
    <section className="complete-screen page-enter">
          <div className="complete-icon">✓</div>
          <p className="eyebrow">QUEST CONCLUÍDA</p>
          <h1>O trabalho foi feito.</h1>
          <p>{lastCompletedWorkout} foi concluído com sucesso.</p>
          <div className="reward"><small>RECOMPENSA</small><strong>+{lastXpReward.total.toLocaleString("pt-BR")} XP</strong><span>{lastXpReward.achievements>0?`Treino: +${lastXpReward.workout.toLocaleString("pt-BR")} XP · Conquistas: +${lastXpReward.achievements.toLocaleString("pt-BR")} XP`:`Treino concluído: +${lastXpReward.workout.toLocaleString("pt-BR")} XP`}</span></div>
          {completionPhase==="summary"&&<button className="primary" onClick={advanceWorkoutCompletion}>{completionAchievementItems.length>0?"Ver conquistas":isPractitionerTab?"Fechar treino":"Voltar \u00e0 sele\u00e7\u00e3o de personagens"}</button>}
        </section>
  );
}
