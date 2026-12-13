"use client";

import { useState } from "react";
import { TeamAvatarSelector } from "../avatars/TeamAvatarSelector";
import { AvatarLibrary } from "../avatars/AvatarLibrary";
import { chooseMasterAvatar, counselorAvatarPath } from "../../app/team-avatar-catalog.mjs";
import { AVATAR_SEASON } from "../../app/avatar-catalog.mjs";
import { allowedTrainerTab, can } from "../../app/access-control.mjs";
import { updateCounselorAvatar } from "../../app/teacher-profiles.mjs";
import { assetUrl } from "../../lib/asset-url";
import { TrainerAchievementsTab } from "./TrainerAchievementsTab";
import { TrainerTrackingTab } from "./TrainerTrackingTab";
import { TrainerExercisesTab } from "./TrainerExercisesTab";
import { TrainerWorkoutsTab } from "./TrainerWorkoutsTab";
import { TrainerTeachersTab } from "./TrainerTeachersTab";
import { TrainerPractitionersTab } from "./TrainerPractitionersTab";
import { TrainerSecurityTab } from "./TrainerSecurityTab";
import type { AppController } from "../../app/hooks/use-app-controller";

// Título e linha de apoio de cada aba (só texto; a aba em si não muda).
const TAB_HEAD: Record<string, [string, string]> = {
  tracking: ["Acompanhamento", "Como cada praticante está treinando."],
  workouts: ["Treinos", "Monte os treinos e prescreva a sequência de cada praticante."],
  exercises: ["Exercícios", "Biblioteca de exercícios usada nos treinos."],
  achievements: ["Conquistas", "Famílias de conquistas, marcos e conquistas especiais."],
  avatars: ["Avatares", "Avatares da equipe e dos praticantes, por classe."],
  practitioners: ["Praticantes", "Perfis, PIN e acesso dos praticantes."],
  teachers: ["Professores", "Conselheiros da equipe e seus acessos."],
  security: ["Segurança dos dados", "Cópia de segurança e restauração dos dados deste computador."],
};

// Painel do treinador (Mestre/Conselheiro): menu lateral em três grupos (Dia a dia, Biblioteca, Gestão),
// o perfil do Mestre/Conselheiro no topo do menu (abre a escolha de avatar) e o conteúdo da aba.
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
  const [avatarOpen, setAvatarOpen] = useState(false);
  const me = currentRole === "guild-master"
    ? { name: masterProfile.name, role: "Mestre", avatar: masterProfile.avatarSrc }
    : routedAdministrativeProfile
      ? { name: routedAdministrativeProfile.name, role: "Conselheiro", avatar: counselorAvatarPath(routedAdministrativeProfile.avatarSrc) }
      : null;
  const [title, support] = TAB_HEAD[adminTab] ?? ["Painel do treinador", ""];
  return (
    <div className={trainerStandalone ? "trainer-page-shell gr-trainer-shell page-enter" : "modal-backdrop"} onClick={trainerStandalone ? undefined : closeTrainerArea}>
          <section className={`admin-modal role-${currentRole} gr-trainer ${trainerStandalone ? "trainer-page" : ""}`} aria-label="Painel do treinador" onClick={e => e.stopPropagation()}>
            {!trainerStandalone && <button className="modal-close" aria-label="Fechar" onClick={closeTrainerArea}>×</button>}
            <aside className="gr-trainer-side">
              {me && <button type="button" className="gr-trainer-me" aria-expanded={avatarOpen} aria-controls="gr-trainer-avatar" onClick={() => setAvatarOpen(open => !open)} title="Trocar avatar">
                <span className="gr-medal gr-trainer-me-medal"><img src={assetUrl(me.avatar)} alt="" /></span>
                <span className="gr-trainer-me-id"><strong>{me.name}</strong><small>{me.role}</small></span>
              </button>}
              <nav className="admin-tabs gr-trainer-nav" aria-label="Abas administrativas">
              <p className="gr-trainer-group">Dia a dia</p>
              {allowedTrainerTab(currentRole,"tracking") && <button aria-current={adminTab === "tracking" ? "page" : undefined} className={adminTab === "tracking" ? "active" : ""} onClick={() => changeTrainerTab("tracking")}>Acompanhamento <b>{trackingDashboards.length}</b></button>}
              {allowedTrainerTab(currentRole,"workouts") && <button aria-current={adminTab === "workouts" ? "page" : undefined} className={adminTab === "workouts" ? "active" : ""} onClick={openWorkoutAdminTab}>Treinos <b>{workoutLibrary.length}</b></button>}
              <p className="gr-trainer-group">Biblioteca</p>
              {allowedTrainerTab(currentRole,"exercises") && <button aria-current={adminTab === "exercises" ? "page" : undefined} className={adminTab === "exercises" ? "active" : ""} onClick={openExerciseAdminTab}>Exercícios <b>{adminExercises.length}</b></button>}
              {allowedTrainerTab(currentRole,"achievements") && <button aria-current={adminTab === "achievements" ? "page" : undefined} className={adminTab === "achievements" ? "active" : ""} onClick={() => changeTrainerTab("achievements")}>Conquistas <b>{masterAchievementCatalog.definitions.length}</b></button>}
              {allowedTrainerTab(currentRole,"avatars") && <button aria-current={adminTab === "avatars" ? "page" : undefined} className={adminTab === "avatars" ? "active" : ""} onClick={() => changeTrainerTab("avatars")}>Avatares <b>{AVATAR_SEASON.totalAvatars}</b></button>}
              <p className="gr-trainer-group">Gestão</p>
              {allowedTrainerTab(currentRole,"practitioners") && <button aria-current={adminTab === "practitioners" ? "page" : undefined} className={adminTab === "practitioners" ? "active" : ""} onClick={() => changeTrainerTab("practitioners")}>Praticantes <b>{currentAdminStudents.length}</b></button>}
              {allowedTrainerTab(currentRole,"teachers") && <button aria-current={adminTab === "teachers" ? "page" : undefined} className={adminTab === "teachers" ? "active" : ""} onClick={() => changeTrainerTab("teachers")}>Professores <b>{activeTeachers.length}</b></button>}
              {allowedTrainerTab(currentRole,"security") && <button aria-current={adminTab === "security" ? "page" : undefined} className={adminTab === "security" ? "active" : ""} onClick={() => changeTrainerTab("security")}>Segurança dos dados</button>}
              </nav>
            </aside>

            <div className="gr-trainer-main">
            <header className="gr-trainer-head">
              <h1 className="gr-title">{title}</h1>
              {support && <p className="gr-mute">{support}</p>}
            </header>
            {avatarOpen && <div id="gr-trainer-avatar" className="gr-panel gr-trainer-avatar">
              {currentRole==="guild-master"&&<TeamAvatarSelector role="guild-master" title="Avatar do Mestre" currentPath={masterProfile.avatarSrc} onConfirm={(_,id)=>{const choice=chooseMasterAvatar(id);if(choice)setMasterVisual(choice);}}/>}
              {currentRole==="counselor"&&routedAdministrativeProfile&&<TeamAvatarSelector role="counselor" title="Meu avatar de Conselheiro" currentPath={counselorAvatarPath(routedAdministrativeProfile.avatarSrc)} onConfirm={(path)=>setTeachers(current=>updateCounselorAvatar(current,routedAdministrativeProfile.id,path,"counselor",route.accessProfileId))}/>}
              <button type="button" className="secondary gr-btn-sm" onClick={() => setAvatarOpen(false)}>Fechar</button>
            </div>}

            {adminTab === "achievements" && currentRole === "guild-master" && trainerAuthorized && can(currentRole,"achievements:manage") && <TrainerAchievementsTab ctx={ctx} />}
            {adminTab === "tracking" && <TrainerTrackingTab ctx={ctx} />}

            {adminTab === "exercises" && <TrainerExercisesTab ctx={ctx} />}

            {adminTab === "workouts" && <TrainerWorkoutsTab ctx={ctx} />}

            {adminTab === "teachers" && currentRole === "guild-master" && <TrainerTeachersTab ctx={ctx} />}

            {adminTab === "practitioners" && <TrainerPractitionersTab ctx={ctx} />}

            {adminTab === "avatars" && currentRole === "guild-master" && trainerAuthorized && can(currentRole,"avatars:view") && <AvatarLibrary />}
            {adminTab === "security" && <TrainerSecurityTab ctx={ctx} />}
            </div>
          </section>
        </div>
  );
}
