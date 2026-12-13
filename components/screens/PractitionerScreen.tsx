"use client";
import { PractitionerWorkoutHistory } from "../practitioners/PractitionerWorkoutHistory";
import { PractitionerAchievementGallery } from "../achievements/PractitionerAchievementGallery";
import type { AppController } from "../../app/hooks/use-app-controller";
import { PractitionerCharacterPanel } from "./PractitionerCharacterPanel";
import { PractitionerProfileTab } from "./PractitionerProfileTab";
import { PractitionerTrainingTab } from "./PractitionerTrainingTab";

// Tela do Praticante: painel do personagem e abas Perfil, Treino de hoje, Registros e Conquistas.
export function PractitionerScreen({ ctx }: { ctx: AppController }) {
  const {
    achievementGalleryModel,
    achievementGalleryVisible,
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
  return (
    <section className="workout-screen page-enter">
          <PractitionerCharacterPanel ctx={ctx} />

          <div className={`quest-panel ${profileTab === "training" ? `workout-tier-view ${currentWorkoutTier}` : ""}`}>
            <nav className="profile-tabs" aria-label="Perfil do praticante">
              <button className={profileTab === "profile" ? "active" : ""} onClick={() => { setProfileTab("profile"); setHighlightedHistoryId(null); }}>Perfil</button>
              <button className={profileTab === "training" ? "active" : ""} onClick={() => setProfileTab("training")}>Treino de hoje</button>
              <button className={profileTab === "history" ? "active" : ""} onClick={() => { setProfileTab("history"); setHighlightedHistoryId(null); setHistoryNotice(""); }}>Registro de treinos</button>
              {achievementGalleryVisible && <button className={profileTab === "achievements" ? "active" : ""} onClick={() => { setProfileTab("achievements"); setHighlightedHistoryId(null); }}>Galeria de Conquistas</button>}
            </nav>
            {profileTab === "profile" ? <PractitionerProfileTab ctx={ctx} /> : profileTab === "achievements" ? (
              <PractitionerAchievementGallery model={achievementGalleryModel} />
            ) : profileTab === "history" ? (
              <PractitionerWorkoutHistory
                entries={studentWorkoutHistory}
                storage={historyStorage}
                notice={historyNotice}
                highlightedId={highlightedHistoryId}
                onDelete={(entry,button)=>{historyDeleteTriggerRef.current=button;setPendingHistoryDelete(entry.id);setHistoryDeleteStep("initial");setHistoryDeleteConfirmation("");setHistoryNotice("")}}
              />
            ) : <PractitionerTrainingTab ctx={ctx} />}
          </div>
        </section>
  );
}
