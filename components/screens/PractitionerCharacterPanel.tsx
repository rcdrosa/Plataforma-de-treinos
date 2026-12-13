"use client";

import { GameAvatar } from "../shared/GameAvatar";
import { CURRENT_SEASON } from "../../app/season-config.mjs";
import { PractitionerEarnedEmblems } from "../achievements/PractitionerEarnedEmblems";
import { XP_REWARDS } from "../../app/xp-progression.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Painel lateral do personagem: avatar, nível, experiência, contador de treinos e emblemas.
export function PractitionerCharacterPanel({ ctx }: { ctx: AppController }) {
  const {
    achievementGalleryVisible,
    achievementShowcaseModel,
    levelXpTarget,
    setProfileTab,
    student,
    studentAvatarStage,
    totalWorkouts,
    totalXp,
    xpProgress,
    xpView,
  } = ctx;
  return (
    <aside className="character-panel">
            <GameAvatar classId={"classId" in student ? student.classId : undefined} className={student.className} gender={student.avatarGender} level={student.level} size="hero" context="profile" />
            <p className="eyebrow">PRATICANTE</p>
            <h2>{student.name}</h2>
            <p className="class-name">{student.className} · Nível {student.level}</p>
            <span className="avatar-evolution-chip">Avatar {studentAvatarStage}/{CURRENT_SEASON.avatarStageCount} · {studentAvatarStage < CURRENT_SEASON.avatarStageCount ? `próxima evolução no nível ${studentAvatarStage * CURRENT_SEASON.levelsPerAvatarStage + 1}` : "evolução máxima"}</span>
            <div className="xp-label"><span>Experiência</span><b>{xpView.isMaxLevel?`${totalXp.toLocaleString("pt-BR")} XP · ${xpView.maxLevelLabel}`:`${xpView.xp.toLocaleString("pt-BR")} / ${levelXpTarget?.toLocaleString("pt-BR")} XP · ${totalXp.toLocaleString("pt-BR")} XP total`}</b></div>
            {!xpView.isMaxLevel&&<div className="xp-bar"><span style={{width:`${xpProgress}%`}} /></div>}
            <div className="workout-counter"><span>Treinos realizados</span><strong>{totalWorkouts}</strong><small>{XP_REWARDS.workout.toLocaleString("pt-BR")} XP por treino</small></div>
            <PractitionerEarnedEmblems model={achievementShowcaseModel} onOpenGallery={achievementGalleryVisible?()=>setProfileTab("achievements"):undefined} />
          </aside>
  );
}
