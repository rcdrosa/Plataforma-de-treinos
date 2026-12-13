"use client";
import { useState } from "react";
import { PractitionerWorkoutHistory } from "../practitioners/PractitionerWorkoutHistory";
import { PractitionerAchievementGallery } from "../achievements/PractitionerAchievementGallery";
import type { AppController } from "../../app/hooks/use-app-controller";
import { PractitionerCharacterPanel } from "./PractitionerCharacterPanel";
import { PractitionerProfileTab } from "./PractitionerProfileTab";
import { PractitionerTrainingTab } from "./PractitionerTrainingTab";

const TAB_ORDER = ["profile", "training", "history", "achievements"] as const;

// Tela do Praticante: painel do personagem e abas Perfil, Treino de hoje, Registro de treinos e Galeria de conquistas.
// Decisão D-06: o aluno não exclui registro de treino. Só o Mestre, no modo assistido, mantém o "Excluir registro" de antes.
export function PractitionerScreen({ ctx }: { ctx: AppController }) {
  const {
    achievementGalleryModel,
    achievementGalleryVisible,
    assistedAccessActive,
    currentWorkoutTier,
    highlightedHistoryId,
    historyDeleteTriggerRef,
    historyNotice,
    historyStorage,
    profileTab,
    setHighlightedHistoryId,
    setHistoryDeleteConfirmation,
    setHistoryDeleteStep,
    setHistoryNotice,
    setPendingHistoryDelete,
    setProfileTab,
    studentWorkoutHistory,
  } = ctx;
  const [motion, setMotion] = useState<"gr-tab-enter" | "gr-tab-enter-back">("gr-tab-enter");
  const go = (tab: typeof TAB_ORDER[number]) => {
    setMotion(TAB_ORDER.indexOf(tab) >= TAB_ORDER.indexOf(profileTab as typeof TAB_ORDER[number]) ? "gr-tab-enter" : "gr-tab-enter-back");
    setProfileTab(tab);
  };
  const tabLabel = (long: string, short: string) => <><span className="gr-tab-long">{long}</span><span className="gr-tab-short" aria-hidden="true">{short}</span></>;
  return (
    <section className="workout-screen gr-shell page-enter">
          <PractitionerCharacterPanel ctx={ctx} />

          <div className={`quest-panel ${profileTab === "training" ? `workout-tier-view ${currentWorkoutTier}` : ""}`}>
            <nav className="profile-tabs gr-tabs" aria-label="Perfil do praticante">
              <button data-tab="profile" aria-current={profileTab === "profile" ? "page" : undefined} className={profileTab === "profile" ? "active" : ""} onClick={() => { go("profile"); setHighlightedHistoryId(null); }}>{tabLabel("Perfil", "Perfil")}</button>
              <button data-tab="training" aria-current={profileTab === "training" ? "page" : undefined} className={profileTab === "training" ? "active" : ""} onClick={() => go("training")}>{tabLabel("Treino de hoje", "Hoje")}</button>
              <button data-tab="history" aria-current={profileTab === "history" ? "page" : undefined} className={profileTab === "history" ? "active" : ""} onClick={() => { go("history"); setHighlightedHistoryId(null); setHistoryNotice(""); }}>{tabLabel("Registro de treinos", "Registro")}</button>
              {achievementGalleryVisible && <button data-tab="achievements" aria-current={profileTab === "achievements" ? "page" : undefined} className={profileTab === "achievements" ? "active" : ""} onClick={() => { go("achievements"); setHighlightedHistoryId(null); }}>{tabLabel("Galeria de conquistas", "Conquistas")}</button>}
            </nav>
            <div className={`gr-tab-body ${motion}`} key={profileTab}>
            {profileTab === "profile" ? <PractitionerProfileTab ctx={ctx} /> : profileTab === "achievements" ? (
              <PractitionerAchievementGallery model={achievementGalleryModel} />
            ) : profileTab === "history" ? (
              <PractitionerWorkoutHistory
                entries={studentWorkoutHistory}
                storage={historyStorage}
                notice={historyNotice}
                highlightedId={highlightedHistoryId}
                onDelete={assistedAccessActive ? (entry,button)=>{historyDeleteTriggerRef.current=button;setPendingHistoryDelete(entry.id);setHistoryDeleteStep("initial");setHistoryDeleteConfirmation("");setHistoryNotice("")} : undefined}
              />
            ) : <PractitionerTrainingTab ctx={ctx} />}
            </div>
          </div>
        </section>
  );
}
