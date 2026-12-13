"use client";

import { can } from "../../app/access-control.mjs";
import { MasterAchievementLibrary } from "../achievements/MasterAchievementLibrary";
import { emitStoredState } from "../../lib/storage";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Biblioteca de Conquistas do painel do Mestre.
export function TrainerAchievementsTab({ ctx }: { ctx: AppController }) {
  const {
    adminTab,
    administrativeAuthPhase,
    changeMasterAchievementCatalog,
    currentRole,
    masterAchievementCatalog,
    mountAdministrativePanel,
    specialAchievementProfiles,
  } = ctx;
  return (
    <MasterAchievementLibrary role={currentRole} catalog={masterAchievementCatalog} onChange={changeMasterAchievementCatalog} specialAccess={{role:currentRole,hasManagementPermission:can(currentRole,"achievements:manage"),authenticated:administrativeAuthPhase==="authenticated",panelAuthorized:mountAdministrativePanel&&adminTab==="achievements"}} controlledProfiles={specialAchievementProfiles} onXpProfilesChanged={()=>emitStoredState("rpg-terra-practitioners")} />
  );
}
