"use client";

import { PractitionerTracking } from "../practitioners/PractitionerTracking";
import { can } from "../../app/access-control.mjs";
import { localIsoDate } from "../../lib/utils";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Acompanhamento: alertas e evolução dos praticantes.
export function TrainerTrackingTab({ ctx }: { ctx: AppController }) {
  const {
    adminExercises,
    adminStudents,
    allWorkoutHistory,
    chooseStudent,
    currentRole,
    openTrackedWorkoutRecord,
    teachers,
    trackingDashboards,
    trainerAuthorized,
  } = ctx;
  return (
    <PractitionerTracking
              authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"tracking:view")}
              items={trackingDashboards}
              evaluationDate={localIsoDate()}
              onOpenProfile={chooseStudent}
              onOpenRecord={openTrackedWorkoutRecord}
              records={allWorkoutHistory}
              profiles={adminStudents}
              teachers={teachers}
              exerciseCatalog={adminExercises}
            />
  );
}
