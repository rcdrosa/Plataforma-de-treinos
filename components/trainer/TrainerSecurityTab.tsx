"use client";

import { DataSecurityBackup } from "../security/DataSecurityBackup";
import { DemoPractitionerControl } from "../security/DemoPractitionerControl";
import { CloudPanel } from "../cloud/CloudPanel";
import { can } from "../../app/access-control.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Segurança dos Dados: backup e restauração.
export function TrainerSecurityTab({ ctx }: { ctx: AppController }) {
  const {
    adminExercises,
    currentRole,
    masterAchievementCatalog,
    trainerAuthorized,
    workoutLibrary,
  } = ctx;
  return (
    <><DataSecurityBackup authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"data-security:export")}/><CloudPanel authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"data-security:export")}/>{process.env.NODE_ENV==="development"&&<DemoPractitionerControl authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"data-security:export")} workouts={workoutLibrary} exerciseCatalog={adminExercises} catalog={masterAchievementCatalog}/>}</>
  );
}
