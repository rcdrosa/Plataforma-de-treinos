"use client";

import { TeamAvatarSelector } from "../avatars/TeamAvatarSelector";
import { AvatarLibrary } from "../avatars/AvatarLibrary";
import { chooseMasterAvatar, counselorAvatarPath } from "../../app/team-avatar-catalog.mjs";
import { AVATAR_SEASON } from "../../app/avatar-catalog.mjs";
import { allowedTrainerTab, can } from "../../app/access-control.mjs";
import { updateCounselorAvatar } from "../../app/teacher-profiles.mjs";
import { TrainerAchievementsTab } from "./TrainerAchievementsTab";
import { TrainerTrackingTab } from "./TrainerTrackingTab";
import { TrainerExercisesTab } from "./TrainerExercisesTab";
import { TrainerWorkoutsTab } from "./TrainerWorkoutsTab";
import { TrainerTeachersTab } from "./TrainerTeachersTab";
import { TrainerPractitionersTab } from "./TrainerPractitionersTab";
import { TrainerSecurityTab } from "./TrainerSecurityTab";
import type { AppController } from "../../app/hooks/use-app-controller";

// Painel do treinador (Mestre/Conselheiro): cabeçalho, abas e conteúdo de cada aba.
export function TrainerPanel({ ctx }: { ctx: AppController }) {
  const {
    activeTeachers,
    adminExercises,
    adminTab,
    changeTrainerTab,
    closeTrainerArea,
    currentAdminStudents,
    currentRole,
    masterAchievementCatalog,
    masterProfile,
    openExerciseAdminTab,
    openWorkoutAdminTab,
    route,
    routedAdministrativeProfile,
    setMasterVisual,
    setTeachers,
    trackingDashboards,
    trainerAuthorized,
    trainerStandalone,
    workoutLibrary,
  } = ctx;
  return (
    <div className={trainerStandalone ? "trainer-page-shell page-enter" : "modal-backdrop"} onClick={trainerStandalone ? undefined : closeTrainerArea}>
          <section className={`admin-modal role-${currentRole} ${trainerStandalone ? "trainer-page" : ""}`} onClick={e => e.stopPropagation()}>
            {!trainerStandalone && <button className="modal-close" aria-label="Fechar" onClick={closeTrainerArea}>×</button>}
            <p className="eyebrow">MODO TREINADOR</p>
            <h2>Painel do treinador</h2>
            {currentRole==="guild-master"&&<TeamAvatarSelector role="guild-master" title="Avatar do Mestre" currentPath={masterProfile.avatarSrc} onConfirm={(_,id)=>{const choice=chooseMasterAvatar(id);if(choice)setMasterVisual(choice);}}/>}
            {currentRole==="counselor"&&routedAdministrativeProfile&&<TeamAvatarSelector role="counselor" title="Meu avatar de Conselheiro" currentPath={counselorAvatarPath(routedAdministrativeProfile.avatarSrc)} onConfirm={(path)=>setTeachers(current=>updateCounselorAvatar(current,routedAdministrativeProfile.id,path,"counselor",route.accessProfileId))}/>}
            <nav className="admin-tabs" aria-label="Abas administrativas">
              {allowedTrainerTab(currentRole,"exercises") && <button className={adminTab === "exercises" ? "active" : ""} onClick={openExerciseAdminTab}>Exercícios <b>{adminExercises.length}</b></button>}
              {allowedTrainerTab(currentRole,"workouts") && <button className={adminTab === "workouts" ? "active" : ""} onClick={openWorkoutAdminTab}>Treinos <b>{workoutLibrary.length}</b></button>}
              {allowedTrainerTab(currentRole,"tracking") && <button className={adminTab === "tracking" ? "active" : ""} onClick={() => changeTrainerTab("tracking")}>Acompanhamento <b>{trackingDashboards.length}</b></button>}
              {allowedTrainerTab(currentRole,"teachers") && <button className={adminTab === "teachers" ? "active" : ""} onClick={() => changeTrainerTab("teachers")}>Professores <b>{activeTeachers.length}</b></button>}
              {allowedTrainerTab(currentRole,"practitioners") && <button className={adminTab === "practitioners" ? "active" : ""} onClick={() => changeTrainerTab("practitioners")}>Praticantes <b>{currentAdminStudents.length}</b></button>}
              {allowedTrainerTab(currentRole,"achievements") && <button className={adminTab === "achievements" ? "active" : ""} onClick={() => changeTrainerTab("achievements")}>Biblioteca de Conquistas <b>{masterAchievementCatalog.definitions.length}</b></button>}
              {allowedTrainerTab(currentRole,"avatars") && <button className={adminTab === "avatars" ? "active" : ""} onClick={() => changeTrainerTab("avatars")}>Avatares <b>{AVATAR_SEASON.totalAvatars}</b></button>}
              {allowedTrainerTab(currentRole,"security") && <button className={adminTab === "security" ? "active" : ""} onClick={() => changeTrainerTab("security")}>Segurança dos Dados</button>}
            </nav>

            {adminTab === "achievements" && currentRole === "guild-master" && trainerAuthorized && can(currentRole,"achievements:manage") && <TrainerAchievementsTab ctx={ctx} />}
            {adminTab === "tracking" && <TrainerTrackingTab ctx={ctx} />}

            {adminTab === "exercises" && <TrainerExercisesTab ctx={ctx} />}

            {adminTab === "workouts" && <TrainerWorkoutsTab ctx={ctx} />}

            {adminTab === "teachers" && currentRole === "guild-master" && <TrainerTeachersTab ctx={ctx} />}

            {adminTab === "practitioners" && <TrainerPractitionersTab ctx={ctx} />}

            {adminTab === "avatars" && currentRole === "guild-master" && trainerAuthorized && can(currentRole,"avatars:view") && <AvatarLibrary />}
            {adminTab === "security" && <TrainerSecurityTab ctx={ctx} />}
          </section>
        </div>
  );
}
