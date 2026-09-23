"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { GameAvatar, avatarStageForLevel } from "../components/shared/GameAvatar";
import { AvatarLibrary } from "../components/avatars/AvatarLibrary";
import { TeamAvatarSelector } from "../components/avatars/TeamAvatarSelector";
import { COUNSELOR_AVATARS, MASTER_PROFILE_STORAGE_KEY, counselorAvatarPath, chooseMasterAvatar, masterAvatarPath, normalizeMasterProfile } from "./team-avatar-catalog.mjs";
import { DataSecurityBackup } from "../components/security/DataSecurityBackup";
import { DemoPractitionerControl } from "../components/security/DemoPractitionerControl";
import { PractitionerTracking } from "../components/practitioners/PractitionerTracking";
import { PractitionerAnnualFrequency } from "../components/practitioners/AnnualFrequency";
import { LoadHistory } from "../components/practitioners/LoadHistory";
import { MasterReadOnlyConsultation } from "../components/practitioners/MasterReadOnlyConsultation";
import { PinFields } from "../components/auth/PinFields";
import { buildPractitionerDashboard } from "./practitioner-dashboard.mjs";
import { MASTER_CONSULTATION_GRANT, MASTER_CONSULTATION_READY, authorizeMasterConsultation, consultationRequest } from "./master-calendar-consultation.mjs";
import { recoverPendingRestoration,sharedRestorationTabCoordinator } from "./backup-restoration.mjs";
import { seasonAvatarStageForLevel } from "./avatar-progression.mjs";
import { AVATAR_SEASON, AVATAR_STAGES, resolveAvatarClass } from "./avatar-catalog.mjs";
import { CURRENT_SEASON } from "./season-config.mjs";
import { TrainingCalendar } from "../components/workout/TrainingCalendar";
import {
  INITIAL_PROFILE_PIN,
  isProfilePinValid,
  migrateDemoProfilePins,
} from "./profile-pin.mjs";
import { replaceExerciseLoadNumber, splitExerciseLoad, validateExerciseLoadNumber } from "./exercise-load.mjs";
import { resolveHistoricalExerciseTechnicalIdentity } from "./workout-history-achievement-compatibility.mjs";
import { exerciseLaterality, exercisePrescriptionSummary, formatExercisePrescription, normalizeStructuredPrescription, prescriptionFieldsFromCatalog, prescriptionMode, prescriptionUnit, validateExercisePrescription } from "./exercise-prescription.mjs";
import { achievementFamilySelectionSummary, exerciseListBadges } from "./exercise-list-badges.mjs";
import {
  canonicalExerciseId,
  commitExecutedLoads,
  latestExecutedLoadFromHistory,
  lastExecutedLoad,
  mergeHistoricalExecutedLoads,
  migrateLegacyExerciseLoads,
  practitionerMemoryId,
  recordExecutedLoad,
  stageExecutedLoad,
} from "./exercise-memory.mjs";
import { filterHallProfiles, guildMasterProfile, profileRole, sortHallProfiles } from "./hall-profiles.mjs";
import { assistedAccessContext, clearAssistedAttempts, isAssistedAccessActive, numericPin, readAssistedAttemptState, recordAssistedFailure } from "./assisted-profile-access.mjs";
import { canManagePractitionerRegistration, civilToday, comparePractitionerProfiles, formatCivilBirthDate, practitionerAge, practitionerFirstName, practitionerRegistrationDraft, preparePractitionerRegistration, preparePractitionerRegistrationEdit, preparePractitionerPinChange, filterPractitionerEntries, sortPractitionerProfiles, TRAINING_CLASSES, validCounselors } from "./practitioner-registration.mjs";
import { allowedTrainerTab, can, safeTrainerTab } from "./access-control.mjs";
import { practitionerMonthlyRanking } from "./monthly-frequency.mjs";
import { createPrescriptionSubstitution, substitutionsForPrescription } from "./prescription-customization.mjs";
import { EXERCISE_NOTE_MAX_LENGTH, EXERCISE_NOTES_STORAGE_KEY, exerciseNoteFor, exerciseNoteKey, normalizeExerciseNotes, saveExerciseNote } from "./exercise-notes.mjs";
import { historicalWorkoutTier, normalizeWorkoutTier, WORKOUT_TIERS, workoutTierMeta } from "./workout-tiers.mjs";
import { seedTestCyclePlans, seedTestProfiles, seedTestWorkouts } from "./test-scenarios.mjs";
import { INITIAL_ACHIEVEMENT_CATALOG } from "./achievement-catalog.mjs";
import { persistAchievementCatalogChange, prepareAchievementCatalogChange, readAchievementCatalogForLibrary } from "./achievement-library.mjs";
import { hydrateTestAchievementPersistence, isAuthorizedTestAchievementProfile, processTestAchievementCompletion } from "./test-achievement-persistence.mjs";
import { isEligibleAchievementProfile,isEligibleRealAchievementProfile } from "./achievement-profile-access.mjs";
import { hydrateRealAchievementPersistence,processRealAchievementCompletion,readRealAchievementActivation } from "./real-achievement-persistence.mjs";
import { buildPractitionerAchievementGallery } from "./achievement-gallery.mjs";
import { PractitionerAchievementGallery, type AchievementGalleryModel } from "../components/achievements/PractitionerAchievementGallery";
import { buildPractitionerAchievementShowcase } from "./achievement-showcase.mjs";
import { PractitionerEarnedEmblems, type AchievementShowcaseModel } from "../components/achievements/PractitionerEarnedEmblems";
import { MasterAchievementLibrary } from "../components/achievements/MasterAchievementLibrary";
import { SPECIAL_ACHIEVEMENT_GRANTS_CHANGED_EVENT,createSpecialAchievementGrantRepository } from "./special-achievement-grants.mjs";
import { ACHIEVEMENT_NOTIFICATIONS_CHANGED_EVENT,absorbAchievementNotificationBaseline,acknowledgeAchievementNotifications,buildAchievementNotificationQueue,buildWorkoutAchievementCelebration,initializeAchievementNotificationBaseline,readAchievementNotificationBaseline,readAutomaticAchievementInventory,reconcileAchievementNotifications } from "./achievement-notifications.mjs";
import { AchievementNotificationDialog,type AchievementNotificationView } from "../components/achievements/AchievementNotificationDialog";
import { normalizeXpProfile,XP_REWARDS,xpProgressView } from "./xp-progression.mjs";
import { absorbXpRewardBaseline,automaticAchievementXpRewardId,initializeXpRewardBaseline,reconcileXpRewards,reconcileXpRewardsFromBaseline,specialAchievementXpRewardId } from "./xp-rewards.mjs";
import { editWorkoutInCurrentTab, openWorkoutCreator, readWorkoutCreatorRoute, trainerReturnRoute } from "./workout-creator-route.mjs";
import { buildPrescriptionConfirmation, prescriptionCountLabel } from "./prescription-confirmation.mjs";
import { prescriptionPickerGroups } from "./prescription-picker.mjs";
import { prescriptionDraftChanged, prescriptionNeedsExitWarning } from "./prescription-draft-guard.mjs";
import { workoutBlockCompletion, workoutHistoryCompletion } from "./partial-workout-completion.mjs";
import { executionLoadSubmissionAllowed, loadRecordIdentity, positionLatestLoadInView, prescriptionProgressLabel, previousExecutionLoads, recentWorkoutStatus } from "./practitioner-experience-clarity.mjs";
import { canChooseOwnWorkout, prepareFreeWorkoutSelection, projectCycleChronology, workoutLetterForId, workoutPrescriptionSignature } from "./free-workout-selection.mjs";
import { closeDialogAndRestoreFocus, closeOnDirectBackdrop } from "./modal-interactions.mjs";
import { EXERCISE_CATALOG_KEY, EXERCISE_FILTER_OPTIONS_KEY, EXERCISE_INSTRUCTION_LIMIT, EXERCISE_QUARANTINE_KEY, commitExerciseCatalogTransfer, duplicateCatalogExercise, exerciseReferenceLocations, filterCatalogExercises, hydrateAndSeedExerciseCatalog, initialExerciseFilterOptions, legacyExerciseDuplicateGroups, mutateFilterOption, normalizeCatalogExercise, normalizeExerciseFilterOptions, permanentlyDeleteExercise, quarantineExercise, restoreExercise, validateCatalogExercise } from "./exercise-library.mjs";
import {
  authorizedPractitionersForSession, activeCounselorsForPractitioner, addTeacherProfile, prescriptionPractitioners, canAccessPractitioner, clearAccessSession, completedCyclesForPractitioners,
  createTeacherProfile, initialTeacherProfiles,
  normalizeTeacherProfiles, permanentlyDeleteTeacher, quarantineTeacher, readAccessSession, resolveAdministrativeAuthPhase,
  practitionerLinkLabel, restoreTeacher, shouldMountAdministrativePanel, TEACHERS_STORAGE_KEY, updateTeacherProfile, updateCounselorAvatar,
  workoutIsPrescribedForPractitioners, writeAccessSession,
} from "./teacher-profiles.mjs";
import { removeLegacyMenstrualData } from "./privacy-migrations.mjs";
import { removeLegacyAchievements } from "./legacy-achievements-cleanup.mjs";
import {
  archiveWorkout,
  commitWorkoutCompletion,
  createWorkoutCompletion,
  duplicateWorkoutTemplate,
  permanentlyDeleteWorkout,
  persistWorkoutLibrary,
  matchesPermanentDeleteConfirmation,
  removeWorkoutSourceLoads,
  recoverPendingLibraryMutation,
  recoverPendingWorkoutCompletion,
  restoreWorkout,
  saveWorkoutToStorage,
  snapshotPrescriptionWorkouts,
  sortWorkoutsForDisplay,
  WORKOUT_ARCHIVE_SNAPSHOTS_KEY,
  WORKOUT_QUARANTINE_KEY,
} from "./workout-operations.mjs";
import type {
  AdminExercise, CycleCompletion, CyclePlan, CyclePlans,
  ExerciseEditState, ExerciseLoadHistory, ExerciseMeasureType, ExerciseMovementPattern,
  ExerciseSubstitution, ExerciseSubstitutions, MovementPattern,
  PractitionerProfile, PractitionerRemovalState, QuarantinedWorkout, Screen,
  TrainingLog, TrainingSyncMessage, WorkoutHistory, WorkoutHistoryBlock,
  WorkoutHistoryEntry, WorkoutBlock, WorkoutLetter, WorkoutTemplate, WorkoutTier,
  WorkoutExercise,
} from "../types";

const trainingClasses = TRAINING_CLASSES;
const avatarStages = AVATAR_STAGES;

const students = [
  { name: "Ana", className: "Forjador", level: 7, initials: "AN", color: "ember", pin: INITIAL_PROFILE_PIN },
  { name: "Carlos", className: "Corredor", level: 4, initials: "CA", color: "stone", pin: INITIAL_PROFILE_PIN },
  { name: "Luiza", className: "Sábio", level: 9, initials: "LU", color: "moss", pin: INITIAL_PROFILE_PIN },
  { name: "Marcos", className: "Lutador", level: 6, initials: "MA", color: "iron", pin: INITIAL_PROFILE_PIN },
  { name: "Beatriz", className: "Calis", level: 14, initials: "BE", color: "moss", pin: INITIAL_PROFILE_PIN },
  { name: "Davi", className: "Tank", level: 5, initials: "DA", color: "stone", pin: INITIAL_PROFILE_PIN },
];

function createDefaultPractitionerProfiles() {
  return students.map((item, index) => ({
    ...item,
    id: `practitioner-${normalizeIdentityForId(item.name)}`,
    birthDate: "",
    role: "practitioner" as const,
    active: true,
    quarantined: false,
    avatarGender: (index % 2 === 0 ? "female" : "male") as "female" | "male",
    xpBalance: 0,
    xpTotal: 0,
    progressionSeasonId: CURRENT_SEASON.id,
  }));
}

function normalizeIdentityForId(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

type AdminStudent = PractitionerProfile;
type HallProfile = AdminStudent & { role: "guild-master" | "counselor" | "practitioner"; roleLabel?: string; avatarSrc?: string };
type RankedPractitioner = AdminStudent & { points: number };
type TeacherProfile = (typeof initialTeacherProfiles)[number];
type StoredStateUpdate<T> = T | ((current: T) => T);
type ExerciseFilterType = "equipment"|"movementPattern"|"category"|"achievementFamily";
type ExerciseFilterOption = {id:string;label:string;archived:boolean;builtIn?:boolean};
type ExerciseFilterOptions = Record<ExerciseFilterType,ExerciseFilterOption[]>;
type QuarantinedExercise = {exercise:AdminExercise;archivedAt:string};

function ExerciseListHeading({exercise,families,showLaterality=false}:{exercise:AdminExercise;families:ExerciseFilterOption[];showLaterality?:boolean}) {
  const badges=exerciseListBadges(exercise,families);
  return <strong className="exercise-list-heading">
    <span className="exercise-list-name">{exercise.name}</span>
    {badges.showTest&&<em className="test-data-badge">TESTE</em>}
    {badges.families.map(family=><em key={family.id} className="achievement-family-badge" aria-label={"Família de conquista: "+family.label}>{family.label}</em>)}
    {showLaterality&&exerciseLaterality(exercise)==="unilateral"&&<em className="unilateral-badge">UNILATERAL</em>}
  </strong>;
}
function AchievementFamilyChoice({selectedIds,options,onChange}:{selectedIds:string[];options:ExerciseFilterOption[];onChange:(ids:string[])=>void}) {
  return <details className="achievement-family-choice">
    <summary>{achievementFamilySelectionSummary(selectedIds)}</summary>
    <div className="achievement-family-options">
      {options.filter(option=>!option.archived||selectedIds.includes(option.id)).map(option=><label key={option.id}><input type="checkbox" checked={selectedIds.includes(option.id)} onChange={()=>onChange(selectedIds.includes(option.id)?selectedIds.filter(id=>id!==option.id):[...selectedIds,option.id])} /><span>{option.label}{option.archived?" · ARQUIVADA":""}</span></label>)}
    </div>
  </details>;
}
type SingleExerciseFilterType = Exclude<ExerciseFilterType,"achievementFamily">;
const exerciseFilterField = (type:SingleExerciseFilterType):"equipmentId"|"movementPatternId"|"categoryId" => `${type}Id` as "equipmentId"|"movementPatternId"|"categoryId";

const defaultPractitionerProfiles: PractitionerProfile[] = createDefaultPractitionerProfiles();
const storedStateListeners = new Map<string, Set<() => void>>();

function emitStoredState(key: string) {
  storedStateListeners.get(key)?.forEach((listener) => listener());
}

function subscribeStoredState(key: string, listener: () => void) {
  const listeners = storedStateListeners.get(key) || new Set<() => void>();
  listeners.add(listener);
  storedStateListeners.set(key, listeners);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) storedStateListeners.delete(key);
  };
}

function readStoredJson<T>(raw: string | null, fallback: T, normalize: (value: unknown) => T) {
  if (!raw) return fallback;
  try {
    return normalize(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

function useStoredJsonState<T>(
  key: string,
  fallback: T,
  normalize: (value: unknown) => T,
): [T, (update: StoredStateUpdate<T>) => void] {
  const subscribe = useCallback((listener: () => void) => subscribeStoredState(key, listener), [key]);
  const getSnapshot = useCallback(() => window.localStorage.getItem(key), [key]);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const value = useMemo(() => readStoredJson(raw, fallback, normalize), [fallback, normalize, raw]);
  const setValue = useCallback((update: StoredStateUpdate<T>) => {
    const current = readStoredJson(window.localStorage.getItem(key), fallback, normalize);
    const next = typeof update === "function"
      ? (update as (current: T) => T)(current)
      : update;
    window.localStorage.setItem(key, JSON.stringify(next));
    emitStoredState(key);
  }, [fallback, key, normalize]);
  return [value, setValue];
}

function normalizePractitionerProfiles(value: unknown): AdminStudent[] {
  if (!Array.isArray(value)) return defaultPractitionerProfiles;
  return value.map((item, index) => normalizeXpProfile({
    ...item,
    id: item.id || `practitioner-${normalizeIdentityForId(item.name || `legacy-${index}`)}`,
    role: "practitioner",
    quarantined: Boolean(item.quarantined),
    avatarGender: item.avatarGender || (index % 2 === 0 ? "female" : "male"),
    isTestData: item.isTestData === true,
  })) as AdminStudent[];
}

function subscribeLocation(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

function getLocationSearch() {
  return window.location.search;
}

function resolveStateUpdate<T>(update: StoredStateUpdate<T>, current: T) {
  return typeof update === "function"
    ? (update as (current: T) => T)(current)
    : update;
}

const exercises = [
  { block: "A", name: "Levantamento terra", prescription: "4 × 6" },
  { block: "A", name: "Stiff com halteres", prescription: "3 × 10" },
  { block: "A", name: "Prancha frontal", prescription: "4 × 30s" },
  { block: "B", name: "Remada no TRX", prescription: "3 × 10" },
  { block: "B", name: "Passada com suporte", prescription: "3 × 8" },
  { block: "C", name: "Kettlebell swing", prescription: "5 × 15" },
];

const defaultMovementPatterns: Record<string, MovementPattern> = {
  "Levantamento terra": "Dominante de quadril",
  "Stiff com halteres": "Dominante de quadril",
  "Prancha frontal": "Anti-hiperextensão",
  "Remada no TRX": "Puxar horizontal",
  "Passada com suporte": "Dominante de joelho base alternada",
  "Kettlebell swing": "Dominante de quadril",
};

const defaultAdminExercises: AdminExercise[] = exercises.map((item,index) => ({
  id: `catalog-exercise-${index}`,
  name: item.name,
  category: item.block === "A" ? "Força" : item.block === "B" ? "Auxiliar" : "Metabólico",
  movementPattern: defaultMovementPatterns[item.name] || "",
  prescription: item.prescription,
  laterality: "bilateral",
}));

const blankAdminExercise = (): Omit<AdminExercise,"id"> => ({ name:"", category:"", movementPattern:"", prescription:"", laterality:"bilateral", measureType:"repetitions", equipmentId:"", movementPatternId:"", categoryId:"", achievementFamilyIds:[], isTestData:false, instruction:"" });

function normalizeAdminExercises(value: unknown): AdminExercise[] {
  if (!Array.isArray(value)) return defaultAdminExercises;
  return value.map((item, index) => ({ ...normalizeCatalogExercise(item,index), category:String(item?.category||"Força"), movementPattern:item?.movementPattern||"", prescription:String(item?.prescription||"") })) as AdminExercise[];
}

const defaultCatalogExerciseIds: Record<string, string> = {
  "Levantamento terra": "catalog-exercise-0",
  "Stiff com halteres": "catalog-exercise-1",
  "Prancha frontal": "catalog-exercise-2",
  "Remada no TRX": "catalog-exercise-3",
  "Passada com suporte": "catalog-exercise-4",
  "Kettlebell swing": "catalog-exercise-5",
};

const workoutLetters: WorkoutLetter[] = ["A", "B", "C", "D"];
const workoutTiers = WORKOUT_TIERS as { value: WorkoutTier; label: string; description: string }[];

const rawDefaultWorkoutLibrary: WorkoutTemplate[] = [
  {
    id: "workout-forja",
    name: "Fundamentos da Forja",
    tier: "escudeiro",
    blocks: [
      { id: "forja-principal", name: "Força principal", rounds: 4, exercises: [
        { id: "forja-terra", name: "Levantamento terra", repetitions: "6 rep" },
        { id: "forja-prancha", name: "Prancha frontal", repetitions: "30s" },
      ] },
      { id: "forja-auxiliar", name: "Força auxiliar", rounds: 3, exercises: [
        { id: "forja-remada", name: "Remada no TRX", repetitions: "10 rep" },
        { id: "forja-passada", name: "Passada com suporte", repetitions: "8 cada" },
      ] },
      { id: "forja-final", name: "Finalizador", rounds: 5, exercises: [
        { id: "forja-swing", name: "Kettlebell swing", repetitions: "15 rep" },
      ] },
    ],
  },
  {
    id: "workout-corredor",
    name: "Base do Corredor",
    tier: "escudeiro",
    assignmentType: "class",
    target: "Corredor",
    blocks: [
      { id: "corredor-estabilidade", name: "Estabilidade", rounds: 3, exercises: [
        { id: "corredor-passada", name: "Passada com suporte", repetitions: "8 cada" },
        { id: "corredor-prancha", name: "Prancha frontal", repetitions: "35s" },
      ] },
      { id: "corredor-puxada", name: "Puxada e quadril", rounds: 4, exercises: [
        { id: "corredor-remada", name: "Remada no TRX", repetitions: "10 rep" },
        { id: "corredor-swing", name: "Kettlebell swing", repetitions: "12 rep" },
      ] },
    ],
  },
  {
    id: "workout-sabio",
    name: "Conhecimento em Movimento",
    tier: "aventureiro",
    assignmentType: "class",
    target: "Sábio",
    blocks: [
      { id: "sabio-controle", name: "Controle corporal", rounds: 3, exercises: [
        { id: "sabio-prancha", name: "Prancha frontal", repetitions: "40s" },
        { id: "sabio-remada", name: "Remada no TRX", repetitions: "12 rep" },
      ] },
      { id: "sabio-forca", name: "Força consciente", rounds: 4, exercises: [
        { id: "sabio-terra", name: "Levantamento terra", repetitions: "5 rep" },
        { id: "sabio-passada", name: "Passada com suporte", repetitions: "8 cada" },
      ] },
    ],
  },
  {
    id: "workout-ritmo",
    name: "Ritmo da Terra",
    tier: "lendario",
    assignmentType: "class",
    target: "Todas",
    blocks: [
      { id: "ritmo-potencia", name: "Potência", rounds: 5, exercises: [
        { id: "ritmo-swing", name: "Kettlebell swing", repetitions: "15 rep" },
      ] },
      { id: "ritmo-resistencia", name: "Resistência", rounds: 3, exercises: [
        { id: "ritmo-remada", name: "Remada no TRX", repetitions: "12 rep" },
        { id: "ritmo-prancha", name: "Prancha frontal", repetitions: "45s" },
      ] },
    ],
  },
];

const defaultWorkoutLibrary: WorkoutTemplate[] = rawDefaultWorkoutLibrary.map(workout => ({
  ...workout,
  blocks: workout.blocks.map(block => ({
    ...block,
    exercises: block.exercises.map(exercise => ({
      ...exercise,
      catalogExerciseId: defaultCatalogExerciseIds[exercise.name],
      laterality: "bilateral",
    })),
  })),
}));

const defaultSequenceIds = defaultWorkoutLibrary.slice(0, 3).map(workout => workout.id);
const demoSequenceLengths: Record<string, number> = { Ana: 3, Carlos: 2, Luiza: 2, Marcos: 3, Beatriz: 4, Davi: 2 };
const demoSequenceMigrationKey = "rpg-terra-demo-sequences-v22";
const demoPractitionerMigrationKey = "rpg-terra-demo-practitioners-v44";
const defaultPinMigrationKey = "rpg-terra-default-pin-v1";
const demoCycleMigrationKey = "rpg-terra-demo-cycles-v44";
const demoActivityMigrationKey = "rpg-terra-demo-activities-v44";
const trainingSyncChannelName = "rpg-terra-training-sync";
function notifyTrainingSync(message: TrainingSyncMessage) {
  window.localStorage.setItem("rpg-terra-training-sync-pulse", JSON.stringify(message));
  window.dispatchEvent(new CustomEvent<TrainingSyncMessage>(trainingSyncChannelName, { detail: message }));
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel(trainingSyncChannelName);
    channel.postMessage(message);
    channel.close();
  }
}

function sequenceLabel(count: number) {
  return workoutLetters.slice(0, Math.max(1, Math.min(4, count))).join("");
}

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function movementPatternLabel(pattern: ExerciseMovementPattern) {
  return pattern || "Sem padrão de movimento";
}

function blankWorkout(): WorkoutTemplate {
  return {
    id: "",
    name: "",
    tier: "escudeiro",
    blocks: [{ id: "", name: "Bloco 1", rounds: 3, exercises: [] }],
  };
}

function normalizeCyclePlan(plan?: Partial<CyclePlan>): CyclePlan {
  const workoutIds = Array.isArray(plan?.workoutIds) && plan.workoutIds.length
    ? plan.workoutIds.slice(0, 4)
    : defaultSequenceIds;
  return {
    totalCycles: Math.max(1, Number(plan?.totalCycles) || 6),
    workoutIds,
    workoutSnapshots: plan?.workoutSnapshots && typeof plan.workoutSnapshots === "object"
      ? Object.fromEntries(Object.entries(plan.workoutSnapshots).map(([id, workout]) => [id, removeWorkoutSourceLoads(workout)]))
      : undefined,
    completed: Array.isArray(plan?.completed) ? plan.completed as CycleCompletion[] : [],
    assignedAt: plan?.assignedAt || localIsoDate(),
    updatedAt: plan?.updatedAt || plan?.assignedAt || localIsoDate(),
    ...(plan?.nextWorkoutSelection && typeof plan.nextWorkoutSelection === "object"
      ? { nextWorkoutSelection: plan.nextWorkoutSelection }
      : {}),
  };
}

function localIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeExerciseSearch(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function snapshotWorkoutBlocks(workout: WorkoutTemplate, practitionerId: string, loadHistory: ExerciseLoadHistory, completedHistory: WorkoutHistoryEntry[] = [], pendingLoads: Record<string, string> = {}, exerciseCatalog: AdminExercise[] = []): WorkoutHistoryBlock[] {
  return workout.blocks.map((block) => ({
    id: block.id,
    name: block.name,
    rounds: block.rounds,
    exercises: block.exercises.map((exercise) => {
      const exerciseId = canonicalExerciseId(exercise);
      const catalogExercise=exerciseCatalog.find(item=>item.id===exercise.catalogExerciseId||item.id===exercise.exerciseId||item.id===exercise.id);
      const baseLoad = Object.hasOwn(pendingLoads, exerciseId)
        ? pendingLoads[exerciseId] || "—"
        : latestExecutedLoadFromHistory(completedHistory, exercise)
          || lastExecutedLoad(loadHistory, practitionerId, exercise)
          || "—";
      return {
        id: exercise.id,
        ...(exercise.catalogExerciseId ? { catalogExerciseId: exercise.catalogExerciseId } : {}),
        ...(catalogExercise?.id?{exerciseId:catalogExercise.id}:{}),
        ...(catalogExercise?.achievementFamilyIds?.length?{achievementFamilyIds:[...catalogExercise.achievementFamilyIds]}:{}),
        ...(catalogExercise?.measureType?{measureType:catalogExercise.measureType}:{}),
        name: exercise.name,
        repetitions: formatExercisePrescription(exercise),
        laterality: exerciseLaterality(exercise),
        prescriptionMode: prescriptionMode(exercise),
        prescriptionUnit: prescriptionUnit(exercise),
        ...(exercise.exactValue != null ? { exactValue: exercise.exactValue } : {}),
        ...(exercise.rangeMin != null ? { rangeMin: exercise.rangeMin } : {}),
        ...(exercise.rangeMax != null ? { rangeMax: exercise.rangeMax } : {}),
        load: baseLoad,
      };
    }),
  }));
}

function applyExerciseSubstitutions(workout: WorkoutTemplate, substitutions: ExerciseSubstitution[]) {
  if (!substitutions.length) return workout;
  return {
    ...workout,
    blocks: workout.blocks.map((block) => ({
      ...block,
      exercises: block.exercises.map((exercise) => {
        const latest = [...substitutions].reverse().find((change) => change.blockId === block.id && change.exerciseId === exercise.id);
        return latest ? {
          ...exercise,
          catalogExerciseId: latest.replacementCatalogExerciseId,
          name: latest.replacementName,
          repetitions: latest.repetitions,
          laterality: latest.laterality,
          prescriptionMode: latest.prescriptionMode,
          prescriptionUnit: latest.prescriptionUnit,
          exactValue: latest.exactValue,
          rangeMin: latest.rangeMin,
          rangeMax: latest.rangeMax,
        } : exercise;
      }),
    })),
  };
}

function normalizeWorkoutHistory(raw: unknown, library: WorkoutTemplate[], loadHistory: ExerciseLoadHistory): WorkoutHistory {
  const grouped: WorkoutHistory = {};
  const records: Array<{ studentName: string; entry: Partial<WorkoutHistoryEntry>; index: number }> = [];

  if (Array.isArray(raw)) {
    raw.forEach((value, index) => {
      if (!value || typeof value !== "object") return;
      const entry = value as Partial<WorkoutHistoryEntry>;
      if (entry.studentName) records.push({ studentName: entry.studentName, entry, index });
    });
  } else if (raw && typeof raw === "object") {
    Object.entries(raw as Record<string, unknown>).forEach(([studentName, values]) => {
      if (!Array.isArray(values)) return;
      values.forEach((value, index) => {
        if (value && typeof value === "object") records.push({ studentName, entry: value as Partial<WorkoutHistoryEntry>, index });
      });
    });
  }

  records.forEach(({ studentName, entry, index }) => {
    const date = typeof entry.date === "string" && entry.date ? entry.date : localIsoDate();
    const workoutId = typeof entry.workoutId === "string" && entry.workoutId ? entry.workoutId : "workout-legacy";
    const template = library.find((workout) => workout.id === workoutId) || defaultWorkoutLibrary.find((workout) => workout.id === workoutId);
    const letter = workoutLetters.includes(entry.letter as WorkoutLetter) ? entry.letter as WorkoutLetter : "A";
    const safeStudent = studentName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
    const completedAt = typeof entry.completedAt === "string" && entry.completedAt ? entry.completedAt : `${date}T12:00:00.000Z`;
    const blocks = Array.isArray(entry.blocks) && entry.blocks.length
      ? entry.blocks.map((block, blockIndex) => ({
          id: block.id || `history-block-${blockIndex}`,
          name: block.name || `Bloco ${blockIndex + 1}`,
          rounds: Math.max(1, Number(block.rounds) || 1),
          completed: block.completed !== false,
          exercises: Array.isArray(block.exercises) ? block.exercises.map((exercise, exerciseIndex) => {const technicalExercise=resolveHistoricalExerciseTechnicalIdentity({workoutId,blockId:block.id,exercise,library,stableLibrary:defaultWorkoutLibrary});return({
            id: exercise.id || `history-exercise-${exerciseIndex}`,
            ...(technicalExercise.catalogExerciseId?{catalogExerciseId:technicalExercise.catalogExerciseId}:{}),
            ...(technicalExercise.exerciseId?{exerciseId:technicalExercise.exerciseId}:{}),
            ...(Array.isArray(exercise.achievementFamilyIds)&&exercise.achievementFamilyIds.length?{achievementFamilyIds:[...exercise.achievementFamilyIds]}:{}),
            ...(typeof exercise.achievementFamilyId === "string"&&exercise.achievementFamilyId?{achievementFamilyId:exercise.achievementFamilyId}:{}),
            ...(exercise.measureType?{measureType:exercise.measureType}:{}),
            name: exercise.name || "Exercício",
            repetitions: exercise.repetitions || "—",
            ...(exercise.laterality ? { laterality: exercise.laterality } : {}),
            ...(exercise.prescriptionMode ? { prescriptionMode: exercise.prescriptionMode } : {}),
            ...(exercise.prescriptionUnit ? { prescriptionUnit: exercise.prescriptionUnit } : {}),
            ...(exercise.exactValue != null ? { exactValue: exercise.exactValue } : {}),
            ...(exercise.rangeMin != null ? { rangeMin: exercise.rangeMin } : {}),
            ...(exercise.rangeMax != null ? { rangeMax: exercise.rangeMax } : {}),
            load: exercise.load || "—",
          })}) : [],
        }))
      : template ? snapshotWorkoutBlocks(template, studentName, loadHistory) : [];

    const normalized: WorkoutHistoryEntry = {
      id: typeof entry.id === "string" && entry.id ? entry.id : `history-${safeStudent}-${date}-${workoutId}-${index}`,
      ...(typeof entry.studentId === "string" && entry.studentId ? { studentId: entry.studentId } : { studentId: studentName }),
      studentName,
      date,
      completedAt,
      workoutId,
      workoutName: typeof entry.workoutName === "string" && entry.workoutName ? entry.workoutName : template?.name || "Treino arquivado",
      workoutTier: historicalWorkoutTier(entry, template ? [template] : library) as WorkoutTier,
      letter,
      sequence: typeof entry.sequence === "string" && entry.sequence ? entry.sequence : sequenceLabel(Math.max(1, defaultSequenceIds.indexOf(workoutId) + 1)),
      cycleNumber: Math.max(1, Number(entry.cycleNumber) || Math.floor(index / Math.max(1, defaultSequenceIds.length)) + 1),
      ...(Number.isInteger(entry.cyclePosition) && Number(entry.cyclePosition) >= 0 ? { cyclePosition: Number(entry.cyclePosition) } : {}),
      prescriptionAssignedAt: typeof entry.prescriptionAssignedAt === "string" && entry.prescriptionAssignedAt ? entry.prescriptionAssignedAt : date,
      ...(Number(entry.xpGranted) > 0 ? { xpGranted: Number(entry.xpGranted) } : {}),
      ...(typeof entry.hadCoffee === "boolean" ? { hadCoffee: entry.hadCoffee } : {}),
      ...(typeof entry.hadTea === "boolean" ? { hadTea: entry.hadTea } : {}),
      ...(entry.completionStatus === "partial" ? { completionStatus: "partial" as const, totalBlockCount: Math.max(blocks.length, Number(entry.totalBlockCount) || 0), completedBlockIds: Array.isArray(entry.completedBlockIds) ? [...new Set(entry.completedBlockIds.filter(id => typeof id === "string"))] : blocks.map(block => block.id), incompleteBlockIds: Array.isArray(entry.incompleteBlockIds) ? [...new Set(entry.incompleteBlockIds.filter(id => typeof id === "string"))] : [], incompleteBlocks: Array.isArray(entry.incompleteBlocks) ? entry.incompleteBlocks.filter(block => block && typeof block.id === "string").map(block => ({ id:block.id, name:typeof block.name === "string" && block.name ? block.name : block.id })) : [] } : {}),
      blocks,
    };
    grouped[studentName] = [...(grouped[studentName] || []), normalized];
  });

  Object.values(grouped).forEach((entries) => entries.sort((a, b) => a.completedAt.localeCompare(b.completedAt)));
  return grouped;
}

function flattenWorkoutHistory(history: WorkoutHistory) {
  return Object.values(history).flat();
}

function mergeWorkoutHistory(primary: WorkoutHistory, secondary: WorkoutHistory) {
  const entries = [...flattenWorkoutHistory(primary), ...flattenWorkoutHistory(secondary)];
  const unique = Array.from(new Map(entries.map((entry) => [entry.id, entry])).values());
  return normalizeWorkoutHistory(unique, defaultWorkoutLibrary, {});
}

async function persistWorkoutHistory(entries: WorkoutHistoryEntry[]) {
  const response = await fetch("/api/workout-history", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ entries }),
  });
  if (!response.ok) throw new Error("Não foi possível salvar o registro de treinos.");
}

function ExerciseAutocomplete({ exercise, catalog, onNameChange, onSelect, autoFocus = false }: {
  exercise: WorkoutExercise;
  catalog: AdminExercise[];
  onNameChange: (value: string) => void;
  onSelect: (item: AdminExercise) => void;
  autoFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const query = normalizeExerciseSearch(exercise.name);
  const listId = `exercise-suggestions-${exercise.id}`;
  const suggestions = useMemo(() => catalog
    .filter((item) => !query || normalizeExerciseSearch(item.name).includes(query))
    .sort((a, b) => {
      const aName = normalizeExerciseSearch(a.name);
      const bName = normalizeExerciseSearch(b.name);
      return Number(bName.startsWith(query)) - Number(aName.startsWith(query)) || a.name.localeCompare(b.name, "pt-BR");
    }), [catalog, query]);

  function choose(item: AdminExercise) {
    onSelect(item);
    setOpen(false);
    setActiveIndex(0);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => {
        if (!suggestions.length) return 0;
        const direction = event.key === "ArrowDown" ? 1 : -1;
        return (current + direction + suggestions.length) % suggestions.length;
      });
      return;
    }
    if (event.key === "Enter" && open && suggestions[activeIndex]) {
      event.preventDefault();
      choose(suggestions[activeIndex]);
    }
  }

  return <div className="exercise-autocomplete">
    <input
      type="text"
      autoFocus={autoFocus}
      role="combobox"
      aria-label="Exercício"
      aria-autocomplete="list"
      aria-expanded={open}
      aria-controls={listId}
      aria-activedescendant={open && suggestions[activeIndex] ? `${listId}-${activeIndex}` : undefined}
      value={exercise.name}
      placeholder="Digite para buscar um exercício"
      autoComplete="off"
      onFocus={(event) => { setOpen(true); setActiveIndex(0); event.currentTarget.select(); }}
      onBlur={() => setOpen(false)}
      onChange={(event) => { onNameChange(event.target.value); setOpen(true); setActiveIndex(0); }}
      onKeyDown={handleKeyDown}
    />
    <span className="autocomplete-icon" aria-hidden="true">⌕</span>
    {open && <div className="exercise-suggestions" id={listId} role="listbox" aria-label="Exercícios encontrados">
      {suggestions.length ? suggestions.map((item, index) => <button
        type="button"
        id={`${listId}-${index}`}
        role="option"
        aria-selected={index === activeIndex}
        className={index === activeIndex ? "active" : ""}
        key={`${item.name}-${index}`}
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => setActiveIndex(index)}
        onClick={() => choose(item)}
      ><span><strong>{item.name}</strong><small>{item.category} · {movementPatternLabel(item.movementPattern)}</small></span><b>{item.prescription}</b></button>) : <div className="no-exercise-results"><strong>Nenhum exercício encontrado</strong><small>Continue digitando ou mantenha este nome como um novo exercício.</small></div>}
    </div>}
  </div>;
}

function ExercisePrescriptionEditor({ exercise, onChange, showValidation = false }: { exercise: WorkoutExercise; onChange: (exercise: WorkoutExercise) => void; showValidation?: boolean }) {
  const [touched, setTouched] = useState(false);
  const mode = prescriptionMode(exercise);
  const unit = prescriptionUnit(exercise);
  const validation = validateExercisePrescription(exercise);
  const update = (changes: Partial<WorkoutExercise>) => onChange(normalizeStructuredPrescription({ ...exercise, ...changes }) as WorkoutExercise);
  return <fieldset className="prescription-editor">
    <legend>Tipo de prescrição</legend>
    <label><input type="radio" checked={mode === "exact"} onChange={() => update({ prescriptionMode: "exact", rangeMin: undefined, rangeMax: undefined })} /> Número exato</label>
    <label><input type="radio" checked={mode === "range"} onChange={() => update({ prescriptionMode: "range", prescriptionUnit: "rep", exactValue: undefined })} /> Faixa de repetições</label>
    <label>Unidade<select value={unit} onChange={event => update({ prescriptionUnit: event.target.value as WorkoutExercise["prescriptionUnit"], ...(event.target.value !== "rep" ? { prescriptionMode: "exact", rangeMin: undefined, rangeMax: undefined } : {}) })}><option value="rep">Repetições</option><option value="s">Segundos</option><option value="m">Metros</option></select></label>
    {mode === "exact" ? <label>Quantidade<input type="number" min="1" step="1" value={exercise.exactValue || ""} onBlur={() => setTouched(true)} onChange={event => update({ exactValue: Number(event.target.value) || undefined })} /></label> : <><label>Mínimo<input type="number" min="1" step="1" value={exercise.rangeMin || ""} onBlur={() => setTouched(true)} onChange={event => update({ rangeMin: Number(event.target.value) || undefined })} /></label><label>Máximo<input type="number" min="1" step="1" value={exercise.rangeMax || ""} onBlur={() => setTouched(true)} onChange={event => update({ rangeMax: Number(event.target.value) || undefined })} /></label></>}
    <span className="prescription-preview"><small>PRÉVIA</small><strong>{formatExercisePrescription(exercise) || "Defina a prescrição"}</strong>{exerciseLaterality(exercise) === "unilateral" && <em>UNILATERAL</em>}</span>
    {(touched || showValidation) && !validation.valid && <small className="field-error">{validation.message}</small>}
  </fieldset>;
}

function WorkoutLoadHistoryStrip({ exerciseId, exerciseName, history }: { exerciseId: string; exerciseName: string; history: ExerciseLoadHistory[string][string] }) {
  const stripRef = useRef<HTMLSpanElement | null>(null);
  const chronologicalHistory = [...history].reverse();
  const historyIdentity = chronologicalHistory.map((entry, index) => loadRecordIdentity(entry) || `legacy:${entry.date}:${entry.load}:${index}`).join("|");
  useLayoutEffect(() => {
    positionLatestLoadInView(stripRef.current);
  }, [historyIdentity]);
  return <span className="load-history-strip" ref={stripRef} role="region" aria-label={`Execuções anteriores de ${exerciseName}`} data-exercise-history={exerciseId}>{chronologicalHistory.map((entry, historyIndex) => {
    const formattedDate = new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR", { day:"2-digit", month:"2-digit" });
    const status = historyIndex === chronologicalHistory.length - 1 ? "execução anterior mais recente" : "execução anterior";
    return <span className="previous-load" tabIndex={0} aria-label={`${formattedDate}, ${entry.load}, ${status}`} key={`${entry.recordedAt || entry.date}-${entry.load}-${historyIndex}`}><small>{formattedDate}</small><b>{entry.load}</b><em>{status}</em></span>;
  })}</span>;
}function RPGTerraApplication() {
  const locationSearch = useSyncExternalStore(subscribeLocation, getLocationSearch, () => "");
  const route = useMemo(() => {
    const params = new URLSearchParams(locationSearch);
    const creatorRoute = readWorkoutCreatorRoute(params);
    const practitionerName = params.get("praticante");
    const practitionerId = params.get("perfil");
    const accessRole = params.get("papel");
    const masterConsultation = consultationRequest(params);
    return {
      trainerStandalone: params.get("area") === "treinador",
      trainerWorkoutLibrary: params.get("area") === "treinador" && params.get("aba") === "treinos",
      workoutCreator: creatorRoute.standalone,
      workoutEditId: creatorRoute.workoutId,
      workoutReturnTier: creatorRoute.returnTier as WorkoutTier | "all",
      workoutRecordId: params.get("registro"),
      accessRole,
      masterConsultation,
      accessProfileId: params.get("perfil-admin"),
      practitioner: practitionerName || practitionerId ? {
        id: practitionerId || "",
        name: practitionerName || "",
        className: params.get("classe") || "Forjador",
        level: Number(params.get("nivel")) || 1,
        initials: params.get("iniciais") || (practitionerName || "PR").slice(0, 2).toUpperCase(),
        color: params.get("cor") || "ember",
        avatarGender: params.get("genero") || "female",
      } : null,
    };
  }, [locationSearch]);
  const [screenOverride, setScreen] = useState<Screen | null>(null);
  const screen = screenOverride ?? (route.practitioner || route.accessRole ? "pin" : "select");
  const isPractitionerTab = Boolean(route.practitioner);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const pinSubmittingRef=useRef(false);
  const [masterPin,setMasterPin]=useState("");
  const [masterPinMessage,setMasterPinMessage]=useState("");
  const [masterPinSubmitting,setMasterPinSubmitting]=useState(false);
  const masterPinSubmittingRef=useRef(false);
  const [assistedAccess,setAssistedAccess]=useState<any>(null);
  const [workoutSession, setWorkoutSession] = useState<{
    signature: string;
    executionId: string;
    doneBlocks: string[];
    editingLoad: string | null;
    loadDraft: string;
    pendingLoads: Record<string, string>;
    exerciseEdit: ExerciseEditState | null;
  }>(() => ({ signature: "", executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null }));
  const completedWorkoutSessions = useRef(new Set<string>());
  const [profileTab, setProfileTab] = useState<"profile" | "training" | "history" | "achievements">("profile");
  const [masterConsultationGrant,setMasterConsultationGrant]=useState<any>(null);
  const [showAdminOverride, setShowAdmin] = useState<boolean | null>(null);
  const trainerStandalone = route.trainerStandalone;
  const currentRole = route.accessRole || "practitioner";
  const workoutCreatorStandalone = route.workoutCreator;
  const [showGrimoire, setShowGrimoire] = useState(false);
  const [adminTabOverride, setAdminTab] = useState<"exercises" | "workouts" | "practitioners" | "achievements" | "avatars" | "teachers" | "security" | "tracking" | null>(null);
  const requestedAdminTab = adminTabOverride ?? (route.trainerWorkoutLibrary ? "workouts" : "exercises");
  const adminTab = safeTrainerTab(currentRole, requestedAdminTab);
  const [adminStudents, setAdminStudents] = useStoredJsonState(
    "rpg-terra-practitioners",
    defaultPractitionerProfiles,
    normalizePractitionerProfiles,
  );
  const specialAchievementProfiles = useMemo(() => adminStudents.filter(profile=>profile.active&& !profile.quarantined), [adminStudents]);
  const [masterVisual, setMasterVisual] = useStoredJsonState<{version:number;avatarId:string}|null>(MASTER_PROFILE_STORAGE_KEY, null, normalizeMasterProfile);
  const masterProfile = useMemo(()=>({...guildMasterProfile, avatarSrc: masterAvatarPath(masterVisual)}),[masterVisual]);
  useEffect(()=>{const sync=(event:StorageEvent)=>{if(event.key===MASTER_PROFILE_STORAGE_KEY||event.key===TEACHERS_STORAGE_KEY)emitStoredState(event.key);};window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync);},[]);
  const [teachers, setTeachers] = useStoredJsonState(
    TEACHERS_STORAGE_KEY,
    initialTeacherProfiles,
    normalizeTeacherProfiles,
  );
  const routedAdministrativeProfile = route.accessRole === "guild-master"
    ? masterProfile
    : teachers.find(teacher => teacher.id === route.accessProfileId && teacher.active && !teacher.quarantined) || null;
  const routedPractitionerProfile = route.practitioner
    ? adminStudents.find(profile => route.practitioner?.id ? profile.id === route.practitioner.id : profile.name === route.practitioner?.name) || null
    : null;
  const assistedTargetProfile=routedPractitionerProfile||(route.accessRole==="counselor"?routedAdministrativeProfile:null);
  const assistedAccessActive=isAssistedAccessActive(assistedAccess,{authorizer:guildMasterProfile,target:assistedTargetProfile});
  const assistedAccessInvalid=Boolean(assistedAccess&&!assistedAccessActive);
  const accessSession = typeof window !== "undefined" ? readAccessSession(window.sessionStorage, teachers) : null;
  const expectedAdministrativeId = currentRole === "guild-master" ? guildMasterProfile.id : route.accessProfileId;
  const clientReady = useSyncExternalStore(() => () => {}, () => true, () => false);
  const normalAdministrativeAuthPhase = resolveAdministrativeAuthPhase({
    ready: clientReady,
    profile: routedAdministrativeProfile,
    session: accessSession,
    role: currentRole,
    profileId: expectedAdministrativeId,
  });
  const administrativeAuthPhase=assistedAccessActive&&currentRole==="counselor"?"authenticated":normalAdministrativeAuthPhase;
  const trainerAuthorized = administrativeAuthPhase === "authenticated" && can(currentRole, "trainer:open");
  const showAdmin = showAdminOverride ?? Boolean(route.accessRole && trainerAuthorized);
  const mountAdministrativePanel = shouldMountAdministrativePanel(administrativeAuthPhase, showAdmin && trainerAuthorized);
  const practitionerRegistrationAccess = {
    role: currentRole,
    authenticated: administrativeAuthPhase === "authenticated",
    panelAuthorized: mountAdministrativePanel && adminTab === "practitioners",
    hasManagementPermission: can(currentRole, "practitioners:manage"),
  };
  const activeStudent = routedAdministrativeProfile || routedPractitionerProfile || (route.practitioner
    ? {
        ...route.practitioner,
        pin: adminStudents.find((profile) => profile.name === route.practitioner?.name)?.pin
          || INITIAL_PROFILE_PIN,
      }
    : { ...students[0], avatarGender: "female" });
  const [practitionerView, setPractitionerView] = useState<"current" | "quarantine">("current");
  const [practitionerSearch, setPractitionerSearch] = useState("");
  const [pinEditingId, setPinEditingId] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState({ pin: "", confirmation: "" });
  const [pinEditErrors, setPinEditErrors] = useState<Record<string,string>>({});
  const pinEditOpener = useRef<HTMLButtonElement | null>(null);
  const pinEditFirstInput = useRef<HTMLInputElement | null>(null);
  const pinEditDialog = useRef<HTMLElement | null>(null);
  const [pendingPractitionerRemoval, setPendingPractitionerRemoval] = useState<PractitionerRemovalState | null>(null);
  const [removingPractitioner, setRemovingPractitioner] = useState(false);
  const [practitionerDeleteConfirmation, setPractitionerDeleteConfirmation] = useState("");
  const [practitionerRemovalError, setPractitionerRemovalError] = useState("");
  const [adminExercises, setAdminExercises] = useStoredJsonState<AdminExercise[]>(EXERCISE_CATALOG_KEY, defaultAdminExercises, normalizeAdminExercises);
  const [exerciseQuarantine, setExerciseQuarantine] = useStoredJsonState<QuarantinedExercise[]>(EXERCISE_QUARANTINE_KEY, [], value => Array.isArray(value) ? value as QuarantinedExercise[] : []);
  const [exerciseFilterOptions, setExerciseFilterOptions] = useStoredJsonState<ExerciseFilterOptions>(EXERCISE_FILTER_OPTIONS_KEY, initialExerciseFilterOptions() as ExerciseFilterOptions, value => normalizeExerciseFilterOptions(value) as ExerciseFilterOptions);
  const [exerciseSortMode, setExerciseSortMode] = useState<"alphabetical" | "category">("alphabetical");
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [exerciseFilters, setExerciseFilters] = useState({equipment:[] as string[],movementPattern:[] as string[],category:[] as string[],achievementFamily:[] as string[]});
  const [exerciseLibraryView, setExerciseLibraryView] = useState<"active"|"quarantine"|"filters">("active");
  const [exerciseLibraryNotice, setExerciseLibraryNotice] = useState("");
  const [showNewPractitioner, setShowNewPractitioner] = useState(false);
  const [practitionerDraft, setPractitionerDraft] = useState(() => practitionerRegistrationDraft(null));
  const [practitionerFormErrors, setPractitionerFormErrors] = useState<Record<string,string>>({});
  const [practitionerSaving, setPractitionerSaving] = useState(false);
  const practitionerSavingRef = useRef(false);
  const practitionerModalOpener = useRef<HTMLButtonElement | null>(null);
  const practitionerNameInput = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (!showNewPractitioner) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") closePractitionerRegistration(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  });
  const [newExercise, setNewExercise] = useState<Omit<AdminExercise, "id">>(blankAdminExercise);
  const [exerciseFormResetKey, setExerciseFormResetKey] = useState(0);
  const [editingAdminExercise, setEditingAdminExercise] = useState<AdminExercise | null>(null);
  const [pendingExerciseRemoval, setPendingExerciseRemoval] = useState<AdminExercise | null>(null);
  const [pendingExercisePermanentDelete, setPendingExercisePermanentDelete] = useState<string|null>(null);
  const [exerciseDeleteConfirmation, setExerciseDeleteConfirmation] = useState("");
  const [workoutDraft, setWorkoutDraft] = useState<WorkoutTemplate>(() => blankWorkout());
  const [duplicatingWorkoutName, setDuplicatingWorkoutName] = useState<string | null>(null);
  const [workoutLibraryNotice, setWorkoutLibraryNotice] = useState("");
  const [workoutLibrary, setWorkoutLibrary] = useState<WorkoutTemplate[]>(defaultWorkoutLibrary);
  const [workoutQuarantine, setWorkoutQuarantine] = useState<QuarantinedWorkout[]>([]);
  const [workoutArchiveSnapshots, setWorkoutArchiveSnapshots] = useState<Record<string, WorkoutTemplate>>({});
  const [workoutQuarantineView, setWorkoutQuarantineView] = useState(false);
  const [pendingWorkoutRemoval, setPendingWorkoutRemoval] = useState<{ workoutId: string; step: "initial" | "final" } | null>(null);
  const [pendingWorkoutPermanentDelete, setPendingWorkoutPermanentDelete] = useState<string | null>(null);
  const [workoutDeleteConfirmation, setWorkoutDeleteConfirmation] = useState("");
  const [workoutDraftInitial, setWorkoutDraftInitial] = useState(() => JSON.stringify(blankWorkout()));
  const [workoutCreatorExitConfirmation, setWorkoutCreatorExitConfirmation] = useState(false);
  const [savingWorkout, setSavingWorkout] = useState(false);
  const [workoutSaveNotice, setWorkoutSaveNotice] = useState("");
  const [workoutSaveAttempted, setWorkoutSaveAttempted] = useState(false);
  const [loadedWorkoutEditId, setLoadedWorkoutEditId] = useState<string | null>(null);
  const [previewWorkout, setPreviewWorkout] = useState<WorkoutTemplate | null>(null);
  const previewCloseRef = useRef<HTMLButtonElement>(null);
  const [workoutTierFilter, setWorkoutTierFilter] = useState<WorkoutTier | "all">(() => route.workoutReturnTier || "all");
  const [trainingLog, setTrainingLog] = useState<TrainingLog>({});
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutHistory>({});
  const [historyStorage, setHistoryStorage] = useState<"loading" | "synced" | "local">("loading");
  const [pendingHistoryDelete, setPendingHistoryDelete] = useState<string | null>(null);
  const [historyDeleteStep, setHistoryDeleteStep] = useState<"initial" | "final">("initial");
  const [historyDeleteConfirmation, setHistoryDeleteConfirmation] = useState("");
  const [historyDeleteBusy, setHistoryDeleteBusy] = useState(false);
  const [highlightedHistoryId, setHighlightedHistoryId] = useState<string | null>(null);
  const [historyNotice, setHistoryNotice] = useState("");
  const [completionNotice, setCompletionNotice] = useState("");
  const [showWorkoutCompletionConfirmation, setShowWorkoutCompletionConfirmation] = useState(false);
  const [hadCoffee, setHadCoffee] = useState(false);
  const [hadTea, setHadTea] = useState(false);
  const [workoutCompletionSubmitting, setWorkoutCompletionSubmitting] = useState(false);
  const [cyclePlans, setCyclePlans] = useState<CyclePlans>({});
  const [cyclePrescription, setCyclePrescription] = useState({ student: "Ana", totalCycles: 6, workoutIds: defaultSequenceIds });
  const prescriptionDrafts = useRef<Record<string, typeof cyclePrescription>>({});
  const prescriptionBaselines = useRef<Record<string, typeof cyclePrescription>>({});
  const prescriptionEditedStudents = useRef<Set<string>>(new Set());
  const [prescriptionSearch, setPrescriptionSearch] = useState("");
  const [prescriptionTier, setPrescriptionTier] = useState<WorkoutTier | "all">("all");
  const prescriptionSearchRef = useRef<HTMLInputElement>(null);
  const [pendingPrescriptionConfirmation, setPendingPrescriptionConfirmation] = useState<{ studentName: string; totalCycles: number; workoutIds: string[]; workouts: WorkoutTemplate[] } | null>(null);
  const [prescriptionConfirmationBusy, setPrescriptionConfirmationBusy] = useState(false);
  const [prescriptionConfirmationError, setPrescriptionConfirmationError] = useState("");
  const prescriptionConfirmationLock = useRef(false);
  const prescriptionSubmitRef = useRef<HTMLButtonElement>(null);
  const prescriptionCancelRef = useRef<HTMLButtonElement>(null);
  const [prescriptionNotice, setPrescriptionNotice] = useState("");
  const [exerciseLoadHistory, setExerciseLoadHistory] = useState<ExerciseLoadHistory>({});
  const loadEditButtons = useRef<Record<string, HTMLButtonElement | null>>({});
  const currentExecutionLoadRecords = useRef<Record<string, Record<string, string[]>>>({});
  const [loadFocusRequest, setLoadFocusRequest] = useState<{ stripId: string; requestId: string } | null>(null);
  useLayoutEffect(() => {
    if (!loadFocusRequest) return;
    loadEditButtons.current[loadFocusRequest.stripId]?.focus({ preventScroll:true });
  }, [loadFocusRequest]);
  const [exerciseSubstitutions, setExerciseSubstitutions] = useState<ExerciseSubstitutions>({});
  const [exerciseNotes, setExerciseNotes] = useStoredJsonState<Record<string, string>>(EXERCISE_NOTES_STORAGE_KEY, {}, normalizeExerciseNotes);
  const [editingExerciseNotes, setEditingExerciseNotes] = useState<string[]>([]);
  const [exerciseNoteDrafts, setExerciseNoteDrafts] = useState<Record<string, string>>({});
  const [exerciseMasterPin, setExerciseMasterPin] = useState("");
  const [exerciseMasterPinError, setExerciseMasterPinError] = useState(false);
  const [exerciseMasterAuthorized, setExerciseMasterAuthorized] = useState(false);
  const [masterAchievementCatalog,setMasterAchievementCatalog]=useState(() => {
    if(typeof window==="undefined")return structuredClone(INITIAL_ACHIEVEMENT_CATALOG);
    const read=readAchievementCatalogForLibrary(window.localStorage);
    return read.compatible?read.catalog:structuredClone(INITIAL_ACHIEVEMENT_CATALOG);
  });
  const [lastCompletedWorkout, setLastCompletedWorkout] = useState("Treino");
  const [lastXpReward,setLastXpReward]=useState<{workout:number;achievements:number;total:number}>({workout:XP_REWARDS.workout,achievements:0,total:XP_REWARDS.workout});
  const [hallSearch, setHallSearch] = useState("");
  const teacherNameRef = useRef<HTMLInputElement>(null);
  const [teacherDraft, setTeacherDraft] = useState<{id:string;name:string;presentation:string;avatarSrc:string;practitionerIds:string[]}>({ id: "", name: "", presentation: "Conselheira", avatarSrc: COUNSELOR_AVATARS[0].path, practitionerIds: [] as string[] });
  const [teacherView, setTeacherView] = useState<"active" | "quarantine">("active");
  const [pendingTeacherAction, setPendingTeacherAction] = useState<{ id: string; action: "quarantine" | "restore" | "permanent"; step: "initial" | "final" } | null>(null);
  const [teacherDeleteConfirmation, setTeacherDeleteConfirmation] = useState("");
  const [teacherActionBusy, setTeacherActionBusy] = useState(false);
  useEffect(() => {
    hydrateAndSeedExerciseCatalog(window.localStorage, defaultAdminExercises);
    emitStoredState(EXERCISE_CATALOG_KEY);
    emitStoredState(EXERCISE_QUARANTINE_KEY);
  }, []);
  useEffect(() => {
    if (historyStorage === "loading") return;
    try {
      const inventoriesBefore=new Map(adminStudents.filter(isEligibleAchievementProfile).map(profile=>[profile.id,readAutomaticAchievementInventory(window.localStorage,profile).inventory]));
      hydrateTestAchievementPersistence({
        storage: window.localStorage,
        profiles: adminStudents,
        history: workoutHistory,
        catalog: (()=>{const read=readAchievementCatalogForLibrary(window.localStorage);return read.compatible?read.catalog:INITIAL_ACHIEVEMENT_CATALOG;})(),
        exerciseCatalog: adminExercises,
      });
      hydrateRealAchievementPersistence({
        storage: window.localStorage,
        profiles: adminStudents,
        history: workoutHistory,
        catalog: (()=>{const read=readAchievementCatalogForLibrary(window.localStorage);return read.compatible?read.catalog:INITIAL_ACHIEVEMENT_CATALOG;})(),
        exerciseCatalog: adminExercises,
      });
      for(const profile of adminStudents){
        if(!isEligibleAchievementProfile(profile))continue;
        const inventory=readAutomaticAchievementInventory(window.localStorage,profile).inventory;
        const knownBefore=new Set(inventoriesBefore.get(profile.id)?.items?.map((item:any)=>item.id)||[]),discoveredItems=inventory?.items?.filter((item:any)=>!knownBefore.has(item.id))||[],baselineAt=readAchievementNotificationBaseline({storage:window.localStorage,profile}).baselineInitializedAt,profileHistory=Object.values(workoutHistory).flat().filter((entry:any)=>entry?.studentId===profile.id),silentHistoricalItems=discoveredItems.filter((item:any)=>{const recordId=item?.source?.recordId,entry=profileHistory.find((candidate:any)=>candidate?.id===recordId);return !baselineAt||!entry?.completedAt||Date.parse(entry.completedAt)<Date.parse(baselineAt);});
        if(silentHistoricalItems.length){const historicalInventory={...inventory,items:silentHistoricalItems};absorbXpRewardBaseline({storage:window.localStorage,profile,baselineSources:{automatic:inventory?.items||[]},sources:{automatic:silentHistoricalItems}});absorbAchievementNotificationBaseline({storage:window.localStorage,profile,baselineInventory:inventory,inventory:historicalInventory});}
        const sources={workout:Object.values(workoutHistory).flat().filter((entry:any)=>entry?.studentId===profile.id),automatic:inventory?.items||[]};
        const rewarded=reconcileXpRewards({storage:window.localStorage,profile,sources});
        if(rewarded.credited>0&&rewarded.profiles)setAdminStudents(rewarded.profiles as AdminStudent[]);
      }
    } catch { /* falha técnica de conquistas não afeta a aplicação */ }
  }, [adminExercises, adminStudents, historyStorage, setAdminStudents, workoutHistory]);
  const student = activeStudent;
  const studentMemoryId = practitionerMemoryId(adminStudents.find(item => item.name === student.name) || student);
  const studentAvatarStage = seasonAvatarStageForLevel(student.level);
  const monthPrefix = localIsoDate().slice(0, 7);
  const currentAdminStudents = useMemo(() => {
    const indexed = adminStudents.map((item,index) => ({ item, index })).filter(({item}) => !item.quarantined);
    const alphabetical = (entries: typeof indexed) => [...entries].sort((left,right) => comparePractitionerProfiles(left.item,right.item));
    return [...alphabetical(indexed.filter(({item})=>item.active)), ...alphabetical(indexed.filter(({item})=>!item.active))];
  }, [adminStudents]);
  const visibleAdminStudents = useMemo(() => filterPractitionerEntries(currentAdminStudents, practitionerSearch), [currentAdminStudents, practitionerSearch]);
  const pinEditingPractitioner = pinEditingId ? adminStudents.find(item => item.id === pinEditingId && item.active && !item.quarantined) : null;
  const quarantinedAdminStudents = useMemo(() => {
    const byId = new Map(adminStudents.map((item,index)=>[item.id,index]));
    return sortPractitionerProfiles(adminStudents.filter(item=>item.quarantined)).map(item=>({item,index:byId.get(item.id)!}));
  }, [adminStudents]);
  const sortedActiveStudents = useMemo(() => filterHallProfiles(sortHallProfiles([
    masterProfile,
    ...teachers.filter(teacher => teacher.active && !teacher.quarantined),
    ...adminStudents.filter(item => item.active && !item.quarantined).map(item => ({ ...item, role: "practitioner" })),
  ]), hallSearch) as HallProfile[], [adminStudents, hallSearch, teachers, masterProfile]);
  const accessibleAdminStudents = useMemo(() => sortPractitionerProfiles(authorizedPractitionersForSession(
    adminStudents, currentRole, route.accessProfileId, teachers,
  ) as typeof adminStudents),
  [adminStudents, currentRole, route.accessProfileId, teachers]);
  const prescriptionStudents = useMemo(() => sortPractitionerProfiles(prescriptionPractitioners(adminStudents, currentRole, route.accessProfileId, teachers) as typeof adminStudents), [adminStudents, currentRole, route.accessProfileId, teachers]);
  const duplicateTeacherLinks = useMemo(() => adminStudents.filter(item => activeCounselorsForPractitioner(teachers, item.id).length > 1), [adminStudents, teachers]);
  const relevantPrescriptionConflicts = currentRole === "guild-master" ? duplicateTeacherLinks.length : duplicateTeacherLinks.filter(item => teachers.some(teacher => teacher.id === route.accessProfileId && teacher.practitionerIds.includes(item.id))).length;
  const activeTeachers = useMemo(() => teachers.filter(teacher => teacher.active && !teacher.quarantined), [teachers]);
  const quarantinedTeachers = useMemo(() => teachers.filter(teacher => teacher.quarantined), [teachers]);
  const pendingTeacher = pendingTeacherAction ? teachers.find(teacher => teacher.id === pendingTeacherAction.id) || null : null;
  const ranking = useMemo(() => practitionerMonthlyRanking(adminStudents, trainingLog) as RankedPractitioner[], [adminStudents, trainingLog]);
  const trackingDashboards = useMemo(() => {
    return currentAdminStudents.filter(({item})=>item.active).map(({item})=>{const inventoryRead=typeof window!=="undefined"?readAutomaticAchievementInventory(window.localStorage,item):null;const achievementDocument=inventoryRead?.compatible?{schemaVersion:1,inventories:[inventoryRead.inventory]}:null;const activation=typeof window!=="undefined"?readRealAchievementActivation(window.localStorage,item.id):null;return buildPractitionerDashboard({profile:item,history:workoutHistory[item.name]||[],plan:cyclePlans[item.name],workouts:workoutLibrary,teachers,catalog:masterAchievementCatalog,evaluationDate:localIsoDate(),achievementDocument,activationDate:activation?.compatible?activation.activation?.activationCivilDate:null});});
  },[currentAdminStudents,cyclePlans,masterAchievementCatalog,teachers,workoutHistory,workoutLibrary]);
  const visibleAdminExercises = useMemo(() => filterCatalogExercises(adminExercises,{search:exerciseSearch,...exerciseFilters})
    .sort((a:AdminExercise,b:AdminExercise) => exerciseSortMode === "category" ? String(a.categoryId||a.category).localeCompare(String(b.categoryId||b.category),"pt-BR",{sensitivity:"base"}) || a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"}) : a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})) as AdminExercise[], [adminExercises,exerciseFilters,exerciseSearch,exerciseSortMode]);
  const legacyExerciseDuplicates = useMemo(() => legacyExerciseDuplicateGroups([...adminExercises,...exerciseQuarantine.map(entry=>entry.exercise)]),[adminExercises,exerciseQuarantine]);
  const sortedWorkoutLibrary = useMemo(() => sortWorkoutsForDisplay(workoutLibrary) as WorkoutTemplate[], [workoutLibrary]);
  const visibleWorkoutLibrary = useMemo(() => workoutTierFilter === "all"
    ? sortedWorkoutLibrary
    : sortedWorkoutLibrary.filter(workout => normalizeWorkoutTier(workout.tier) === workoutTierFilter), [sortedWorkoutLibrary, workoutTierFilter]);
  const studentTrainingDates = trainingLog[student.name] || [];
  const totalWorkouts = studentTrainingDates.length;
  const xpView=xpProgressView(student.level,"xpBalance" in student?student.xpBalance:0,{xpTotal:"xpTotal" in student?student.xpTotal:undefined});
  const totalXp=xpView.totalXp,levelXpTarget=xpView.cost,xpProgress=xpView.percentage;
  const studentWorkoutHistory = useMemo(() => [...(workoutHistory[student.name] || [])].sort((a, b) => b.completedAt.localeCompare(a.completedAt)), [student.name, workoutHistory]);
  const allWorkoutHistory = useMemo(() => Object.values(workoutHistory).flat(), [workoutHistory]);
  const masterConsultation = useMemo(() => authorizeMasterConsultation({
    request: route.masterConsultation,
    grant: masterConsultationGrant,
    role: currentRole,
    authenticated: administrativeAuthPhase === "authenticated",
    hasTrackingPermission: can(currentRole,"tracking:view"),
    profiles: adminStudents,
    records: allWorkoutHistory,
  }), [adminStudents, administrativeAuthPhase, allWorkoutHistory, currentRole, masterConsultationGrant, route.masterConsultation]);
  const achievementGalleryProfile = "id" in student ? adminStudents.find(item => item.id === student.id) : undefined;
  const specialGrantRepository = useMemo(() => createSpecialAchievementGrantRepository(), []);
  const [specialAchievements,setSpecialAchievements] = useState<any[]>([]);
  const [specialNotificationSources,setSpecialNotificationSources]=useState<{definitions:any[];grants:any[]}>({definitions:[],grants:[]});
  const [achievementNotificationItems,setAchievementNotificationItems]=useState<AchievementNotificationView[]>([]);
  const [completionAchievementItems,setCompletionAchievementItems]=useState<AchievementNotificationView[]>([]);
  const [completionPhase,setCompletionPhase]=useState<"summary"|"celebration">("summary");
  const [achievementNotificationBusy,setAchievementNotificationBusy]=useState(false);
  const achievementNotificationBusyRef=useRef(false);
  const loadSubmissionRef=useRef(false);
  useEffect(()=>{
    let mounted=true;
    const load=async()=>{if(!isEligibleAchievementProfile(achievementGalleryProfile)){if(mounted)setSpecialAchievements([]);return;}try{const [result,sources]=await Promise.all([specialGrantRepository.forProfile({profile:achievementGalleryProfile}),specialGrantRepository.notificationSourcesForProfile({profile:achievementGalleryProfile})]);if(mounted)setSpecialAchievements(result.items);if(sources.authorized){const rewardResult=reconcileXpRewards({storage:window.localStorage,profile:achievementGalleryProfile,sources:{special:sources.grants}});if(rewardResult.profiles)emitStoredState("rpg-terra-practitioners");}}catch{if(mounted)setSpecialAchievements([]);}};
    const refresh=()=>void load();
    queueMicrotask(refresh);
    window.addEventListener(SPECIAL_ACHIEVEMENT_GRANTS_CHANGED_EVENT,refresh);
    return()=>{mounted=false;window.removeEventListener(SPECIAL_ACHIEVEMENT_GRANTS_CHANGED_EVENT,refresh);};
  },[achievementGalleryProfile,specialGrantRepository]);
  const refreshAchievementNotifications=useCallback(async({present=true}:{present?:boolean}={})=>{
    const ownEligibleProfile=currentRole==="practitioner"&&isPractitionerTab&&screen==="workout"&&routedPractitionerProfile?.id===achievementGalleryProfile?.id&&isEligibleAchievementProfile(achievementGalleryProfile);
    if(!ownEligibleProfile){if(present)setAchievementNotificationItems([]);return{pending:[]};}
    try{
      const sources=await specialGrantRepository.notificationSourcesForProfile({profile:achievementGalleryProfile});
      const inventoryRead=readAutomaticAchievementInventory(window.localStorage,achievementGalleryProfile);
      if(!sources.authorized||!inventoryRead.compatible)return{pending:[]};
      setSpecialNotificationSources({definitions:sources.definitions,grants:sources.grants});
      const reconciled=reconcileAchievementNotifications({storage:window.localStorage,profile:achievementGalleryProfile,inventory:inventoryRead.inventory,specialDefinitions:sources.definitions,specialGrants:sources.grants});
      const catalogRead=readAchievementCatalogForLibrary(window.localStorage),catalog=catalogRead.compatible?catalogRead.catalog:INITIAL_ACHIEVEMENT_CATALOG;
      const queue=buildAchievementNotificationQueue({profile:achievementGalleryProfile,events:reconciled.pending,inventory:inventoryRead.inventory,catalog,specialDefinitions:sources.definitions,specialGrants:sources.grants});
      const rewardIds=new Set(achievementGalleryProfile!.xpRewardIds||[]),activeSpecialRewardIds=new Set(achievementGalleryProfile!.activeSpecialXpRewardIds||[]);
      const withXp=queue.map((item:any)=>({...item,xpBonus:item.source==="automatic"&&rewardIds.has(automaticAchievementXpRewardId(achievementGalleryProfile!.id,item.sourceId))?XP_REWARDS.automaticAchievement:item.source==="special"&&activeSpecialRewardIds.has(specialAchievementXpRewardId(achievementGalleryProfile!.id,item.sourceId))?XP_REWARDS.specialAchievement:0}));
      if(present)setAchievementNotificationItems(withXp as AchievementNotificationView[]);
      return{pending:withXp,sources,inventory:inventoryRead.inventory};
    }catch{return{pending:[]};}
  },[achievementGalleryProfile,currentRole,isPractitionerTab,routedPractitionerProfile?.id,screen,specialGrantRepository]);
  useEffect(()=>{
    if(screen!=="workout"){if(screen!=="complete")queueMicrotask(()=>setAchievementNotificationItems([]));return;}
    const refresh=()=>void refreshAchievementNotifications();queueMicrotask(refresh);
    window.addEventListener(ACHIEVEMENT_NOTIFICATIONS_CHANGED_EVENT,refresh);
    window.addEventListener(SPECIAL_ACHIEVEMENT_GRANTS_CHANGED_EVENT,refresh);
    return()=>{window.removeEventListener(ACHIEVEMENT_NOTIFICATIONS_CHANGED_EVENT,refresh);window.removeEventListener(SPECIAL_ACHIEVEMENT_GRANTS_CHANGED_EVENT,refresh);};
  },[refreshAchievementNotifications,screen]);
  const achievementGalleryModel = useMemo(() => buildPractitionerAchievementGallery({
    profile:achievementGalleryProfile,
    storage:typeof window === "undefined" ? undefined : window.localStorage,
    history:workoutHistory,
    exerciseCatalog:adminExercises,
    getEvaluationDate:localIsoDate,
    specialAchievements,
  }) as AchievementGalleryModel, [achievementGalleryProfile, adminExercises, specialAchievements, workoutHistory]);
  const achievementGalleryVisible = achievementGalleryModel.visible;
  const achievementShowcaseModel = useMemo(() => buildPractitionerAchievementShowcase(achievementGalleryModel) as AchievementShowcaseModel, [achievementGalleryModel]);
  const pendingHistoryEntry = pendingHistoryDelete ? studentWorkoutHistory.find(entry => entry.id === pendingHistoryDelete) || null : null;
  const recentWorkouts = studentWorkoutHistory.slice(0, 2);
  const studentCycle = normalizeCyclePlan(cyclePlans[student.name]);
  const workoutSelectionProfile = "id" in student ? adminStudents.find(item => item.id === student.id) : undefined;
  const studentPrescriptionSignature = workoutPrescriptionSignature(workoutSelectionProfile?.id, studentCycle)
    || `${student.name}|${studentCycle.updatedAt}|${studentCycle.totalCycles}|${studentCycle.workoutIds.join("|")}`;
  const cycleProjection = projectCycleChronology({ profile:workoutSelectionProfile, plan:studentCycle, history:studentWorkoutHistory });
  const prescribedWorkoutId = cycleProjection.nextWorkoutId || studentCycle.workoutIds[0];
  const canSelectProjectedWorkout = canChooseOwnWorkout({
    role:currentRole,
    authenticated:screen === "workout" && !assistedAccessInvalid && routedPractitionerProfile?.id === workoutSelectionProfile?.id,
    sessionPractitionerId:routedPractitionerProfile?.id,
    targetPractitionerId:workoutSelectionProfile?.id,
  });
  const workoutExecutionSignature = `${studentPrescriptionSignature}|${studentCycle.completed.length}|${prescribedWorkoutId}`;
  const currentWorkoutSession = workoutSession.signature === workoutExecutionSignature
    ? workoutSession
    : { signature:workoutExecutionSignature,executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null };
  const { doneBlocks, editingLoad, loadDraft, pendingLoads, exerciseEdit } = currentWorkoutSession;
  const updateWorkoutSession = <Key extends keyof Omit<typeof currentWorkoutSession, "signature">>(
    key: Key,
    update: StoredStateUpdate<(typeof currentWorkoutSession)[Key]>,
  ) => {
    setWorkoutSession((storedSession) => {
      const session = storedSession.signature === workoutExecutionSignature
        ? storedSession
        : { signature:workoutExecutionSignature,executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null };
      return { ...session, [key]: resolveStateUpdate(update, session[key]) };
    });
  };
  const setDoneBlocks = (update: StoredStateUpdate<string[]>) => updateWorkoutSession("doneBlocks", update);
  const setEditingLoad = (update: StoredStateUpdate<string | null>) => updateWorkoutSession("editingLoad", update);
  const setLoadDraft = (update: StoredStateUpdate<string>) => updateWorkoutSession("loadDraft", update);
  const setPendingLoads = (update: StoredStateUpdate<Record<string, string>>) => updateWorkoutSession("pendingLoads", update);
  const setExerciseEdit = (update: StoredStateUpdate<ExerciseEditState | null>) => updateWorkoutSession("exerciseEdit", update);
  const studentWorkoutCount = Math.max(1, studentCycle.workoutIds.length);
  const studentSequence = sequenceLabel(studentWorkoutCount);
  const totalCycleWorkouts = studentCycle.totalCycles * studentWorkoutCount;
  const nextWorkoutLetter = workoutLetterForId(studentCycle, prescribedWorkoutId);
  const archivedCurrentWorkout = workoutQuarantine.find(item => item.workout.id === prescribedWorkoutId)?.workout || workoutArchiveSnapshots[prescribedWorkoutId];
  const prescribedSnapshot = studentCycle.workoutSnapshots?.[prescribedWorkoutId];
  const baseCurrentWorkout = removeWorkoutSourceLoads(prescribedSnapshot || workoutLibrary.find(workout => workout.id === prescribedWorkoutId) || archivedCurrentWorkout || workoutLibrary[0] || defaultWorkoutLibrary[0]);
  const currentWorkoutArchived = Boolean(archivedCurrentWorkout && !workoutLibrary.some(workout => workout.id === prescribedWorkoutId));
  const currentWorkoutChanges = substitutionsForPrescription(exerciseSubstitutions[student.name], baseCurrentWorkout.id, studentPrescriptionSignature) as ExerciseSubstitution[];
  const currentWorkout = applyExerciseSubstitutions(baseCurrentWorkout, currentWorkoutChanges);
  const currentWorkoutTier = normalizeWorkoutTier(currentWorkout.tier);
  const currentBlocks = currentWorkout.blocks;
  const hasUnsavedExerciseNote = editingExerciseNotes.some(noteKey => (exerciseNoteDrafts[noteKey] ?? exerciseNoteFor(exerciseNotes, noteKey)) !== exerciseNoteFor(exerciseNotes, noteKey));
  const blockCompletion = workoutBlockCompletion(currentBlocks, doneBlocks);
  const completedBlocks = blockCompletion.completedBlockIds.length;
  const progress = currentBlocks.length ? Math.round((completedBlocks / currentBlocks.length) * 100) : 0;
  const prescriptionBase = useCallback((name: string) => {
    const plan = cyclePlans[name] ? normalizeCyclePlan(cyclePlans[name]) : undefined;
    return { student: name, totalCycles: plan?.totalCycles || 6, workoutIds: plan?.workoutIds || defaultSequenceIds };
  }, [cyclePlans]);
  const prescriptionDirty = (draft: typeof cyclePrescription) =>
    prescriptionDraftChanged(draft, prescriptionBaselines.current[draft.student] || prescriptionBase(draft.student));
  const hasUnsavedPrescription = prescriptionNeedsExitWarning({
    areaActive: mountAdministrativePanel && adminTab === "workouts",
    role: currentRole,
    currentDraft: cyclePrescription,
    drafts: prescriptionDrafts.current,
    baselines: prescriptionBaselines.current,
    editedStudents: prescriptionEditedStudents.current,
    availableStudents: prescriptionStudents.map(item => item.name),
  });
  useEffect(() => {
    if (!mountAdministrativePanel || adminTab !== "workouts") return;
    let cancelled = false;
    const selected = prescriptionStudents.some(item => item.name === cyclePrescription.student)
      ? cyclePrescription.student : prescriptionStudents[0]?.name || "";
    if (!selected) {
      if (cyclePrescription.student) queueMicrotask(() => {
        if (!cancelled) setCyclePrescription({ student: "", totalCycles: 6, workoutIds: [] });
      });
      return () => { cancelled = true; };
    }
    if (prescriptionEditedStudents.current.has(selected)) return;
    const base = prescriptionBase(selected);
    prescriptionBaselines.current[selected] = { ...base, workoutIds: [...base.workoutIds] };
    if (cyclePrescription.student !== selected || cyclePrescription.totalCycles !== base.totalCycles
      || cyclePrescription.workoutIds.join("|") !== base.workoutIds.join("|")) queueMicrotask(() => {
        if (!cancelled && !prescriptionEditedStudents.current.has(selected)) setCyclePrescription(base);
      });
    return () => { cancelled = true; };
  }, [mountAdministrativePanel, adminTab, prescriptionStudents, prescriptionBase, cyclePrescription.student, cyclePrescription.totalCycles, cyclePrescription.workoutIds]);
  const { selected: selectedPickerWorkouts, available: filteredPickerWorkouts } = prescriptionPickerGroups(sortedWorkoutLibrary, cyclePrescription.workoutIds, prescriptionSearch, prescriptionTier, normalizeWorkoutTier) as { selected: WorkoutTemplate[]; available: WorkoutTemplate[] };
  const currentPrescriptionPlan = cyclePlans[cyclePrescription.student] ? normalizeCyclePlan(cyclePlans[cyclePrescription.student]) : null;
  const completedCyclePlans = completedCyclesForPractitioners(cyclePlans, accessibleAdminStudents, normalizeCyclePlan);
  const profileCompletedCyclePlans = completedCyclesForPractitioners(cyclePlans, [student], normalizeCyclePlan);
  const pendingRemovalStudent = pendingPractitionerRemoval ? adminStudents[pendingPractitionerRemoval.index] : null;
  const pendingRemovalTrajectory = pendingRemovalStudent ? (() => {
    const name = pendingRemovalStudent.name;
    const trainingDates = trainingLog[name] || [];
    const historyEntries = workoutHistory[name] || [];
    const plan = cyclePlans[name] ? normalizeCyclePlan(cyclePlans[name]) : null;
    const timelineDates = [...trainingDates, ...historyEntries.map(entry => entry.date)].filter(Boolean).sort();
    return {
      workouts: trainingDates.length,
      xp: Number(pendingRemovalStudent.xpTotal) || 0,
      records: historyEntries.length,
      completedSessions: plan?.completed.length || 0,
      prescribedSessions: plan ? plan.totalCycles * plan.workoutIds.length : 0,
      firstTraining: timelineDates[0] || "",
      lastTraining: timelineDates[timelineDates.length - 1] || "",
    };
  })() : null;

  useEffect(() => {
    let nextProfiles = readStoredJson(
      window.localStorage.getItem("rpg-terra-practitioners"),
      defaultPractitionerProfiles,
      normalizePractitionerProfiles,
    );
    if (!window.localStorage.getItem(demoPractitionerMigrationKey)) {
      const additions = defaultPractitionerProfiles.filter((item) => ["Beatriz", "Davi"].includes(item.name) && !nextProfiles.some((profile) => profile.name === item.name));
      nextProfiles = [...nextProfiles, ...additions];
      window.localStorage.setItem(demoPractitionerMigrationKey, "1");
    }
    if (!window.localStorage.getItem(defaultPinMigrationKey)) {
      nextProfiles = migrateDemoProfilePins(nextProfiles, students.map((profile) => profile.name));
      window.localStorage.setItem(defaultPinMigrationKey, "1");
    }
    nextProfiles = seedTestProfiles(nextProfiles) as AdminStudent[];
    window.localStorage.setItem("rpg-terra-practitioners", JSON.stringify(nextProfiles));
    emitStoredState("rpg-terra-practitioners");
  }, []);

  useEffect(() => {
    if (profileTab !== "history" || !highlightedHistoryId) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`history-record-${highlightedHistoryId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [profileTab, highlightedHistoryId]);

  useEffect(() => {
    const request=route.masterConsultation;
    if(!request||!window.opener)return;
    const receive=(event:MessageEvent)=>{if(event.origin!==window.location.origin||event.source!==window.opener)return;const data=event.data;if(data?.type!==MASTER_CONSULTATION_GRANT||data.nonce!==request.nonce)return;setMasterConsultationGrant({nonce:data.nonce,profileId:data.profileId,recordId:data.recordId||null});};
    window.addEventListener("message",receive);
    const ready=()=>window.opener?.postMessage({type:MASTER_CONSULTATION_READY,nonce:request.nonce},window.location.origin);
    ready();const retry=window.setInterval(ready,200);const stop=window.setTimeout(()=>window.clearInterval(retry),2000);
    return()=>{window.clearInterval(retry);window.clearTimeout(stop);window.removeEventListener("message",receive);};
  },[route.masterConsultation]);

  useEffect(() => {
    if (screen !== "workout" || !route.workoutRecordId) return;
    const entry = studentWorkoutHistory.find(item => item.id === route.workoutRecordId);
    queueMicrotask(() => {
      setProfileTab("history");
      setHighlightedHistoryId(entry?.id || null);
      setHistoryNotice(entry ? "Registro congelado aberto a partir do Calendário do Mestre." : "O registro congelado solicitado não está disponível.");
    });
  }, [route.workoutRecordId, screen, studentWorkoutHistory]);

  useEffect(() => {
    function readWorkoutLibrary() {
      try {
        recoverPendingLibraryMutation(window.localStorage);
      } catch {
        setWorkoutLibraryNotice("Uma alteração pendente da Biblioteca não pôde ser recuperada.");
      }
      const storedQuarantine = window.localStorage.getItem(WORKOUT_QUARANTINE_KEY);
      let normalizedQuarantine: QuarantinedWorkout[] = [];
      try {
        const parsedQuarantine = storedQuarantine ? JSON.parse(storedQuarantine) as QuarantinedWorkout[] : [];
        normalizedQuarantine = Array.isArray(parsedQuarantine) ? parsedQuarantine.map(entry => ({
          ...entry,
          workout: removeWorkoutSourceLoads(entry.workout),
        })) : [];
      } catch { /* mantém a quarentena vazia quando o valor persistido é inválido */ }
      const stored = window.localStorage.getItem("rpg-terra-workout-library");
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as Array<WorkoutTemplate & { tier?: WorkoutTier }>;
          if (Array.isArray(parsed)) {
            const normalized = parsed.map(workout => ({
              ...removeWorkoutSourceLoads(workout),
              tier: normalizeWorkoutTier(workout.tier, defaultWorkoutLibrary.find(item => item.id === workout.id)?.tier || "escudeiro"),
            }));
            const seededLibrary = seedTestWorkouts(normalized, normalizedQuarantine) as WorkoutTemplate[];
            setWorkoutLibrary(seededLibrary);
            window.localStorage.setItem("rpg-terra-workout-library", JSON.stringify(seededLibrary));
          }
          setWorkoutQuarantine(normalizedQuarantine);
          const storedSnapshots = window.localStorage.getItem(WORKOUT_ARCHIVE_SNAPSHOTS_KEY);
          const parsedSnapshots = storedSnapshots ? JSON.parse(storedSnapshots) as Record<string, WorkoutTemplate> : {};
          setWorkoutArchiveSnapshots(parsedSnapshots && typeof parsedSnapshots === "object" ? parsedSnapshots : {});
          return;
        } catch {
          window.localStorage.removeItem("rpg-terra-workout-library");
        }
      }
      const seededLibrary = seedTestWorkouts(defaultWorkoutLibrary, normalizedQuarantine) as WorkoutTemplate[];
      window.localStorage.setItem("rpg-terra-workout-library", JSON.stringify(seededLibrary));
      window.localStorage.setItem(WORKOUT_QUARANTINE_KEY, JSON.stringify(normalizedQuarantine));
      window.localStorage.setItem(WORKOUT_ARCHIVE_SNAPSHOTS_KEY, "{}");
      setWorkoutLibrary(seededLibrary);
      setWorkoutQuarantine(normalizedQuarantine);
      setWorkoutArchiveSnapshots({});
    }
    readWorkoutLibrary();
    const handleLocalSync = (event: Event) => {
      const message = (event as CustomEvent<TrainingSyncMessage>).detail;
      if (!message || message.type === "library") readWorkoutLibrary();
    };
    const handleVisibility = () => { if (document.visibilityState === "visible") readWorkoutLibrary(); };
    const channel = "BroadcastChannel" in window ? new BroadcastChannel(trainingSyncChannelName) : null;
    const handleChannelSync = (event: MessageEvent<TrainingSyncMessage>) => {
      if (event.data?.type === "library") readWorkoutLibrary();
    };
    channel?.addEventListener("message", handleChannelSync);
    window.addEventListener("storage", readWorkoutLibrary);
    window.addEventListener("focus", readWorkoutLibrary);
    window.addEventListener(trainingSyncChannelName, handleLocalSync);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("storage", readWorkoutLibrary);
      window.removeEventListener("focus", readWorkoutLibrary);
      window.removeEventListener(trainingSyncChannelName, handleLocalSync);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.removeEventListener("message", handleChannelSync);
      channel?.close();
    };
  }, []);

  useEffect(() => {
    function readCycleData() {
      const activeLibrary = readStoredJson(
        window.localStorage.getItem("rpg-terra-workout-library"),
        defaultWorkoutLibrary,
        value => Array.isArray(value) ? value as WorkoutTemplate[] : defaultWorkoutLibrary,
      );
      const archivedLibrary = Object.values(readStoredJson(
        window.localStorage.getItem(WORKOUT_ARCHIVE_SNAPSHOTS_KEY),
        {} as Record<string, WorkoutTemplate>,
        value => value && typeof value === "object" ? value as Record<string, WorkoutTemplate> : {},
      ));
      const prescriptionSource = [...activeLibrary, ...archivedLibrary]
        .filter((workout, index, all) => all.findIndex(item => item.id === workout.id) === index);
      const withPrescriptionSnapshots = (plan: CyclePlan): CyclePlan => plan.workoutSnapshots
        ? plan
        : { ...plan, workoutSnapshots: snapshotPrescriptionWorkouts(prescriptionSource, plan.workoutIds) as Record<string, WorkoutTemplate> };
      const demoPlans: CyclePlans = {
        Beatriz: {
          totalCycles: 3,
          workoutIds: defaultWorkoutLibrary.slice(0, 4).map((workout) => workout.id),
          completed: [
            { workout: "A", workoutId: defaultWorkoutLibrary[0].id, workoutName: defaultWorkoutLibrary[0].name, date: localIsoDate(new Date(Date.now() - 8 * 86400000)) },
            { workout: "B", workoutId: defaultWorkoutLibrary[1].id, workoutName: defaultWorkoutLibrary[1].name, date: localIsoDate(new Date(Date.now() - 6 * 86400000)) },
            { workout: "C", workoutId: defaultWorkoutLibrary[2].id, workoutName: defaultWorkoutLibrary[2].name, date: localIsoDate(new Date(Date.now() - 3 * 86400000)) },
          ],
          assignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)),
          updatedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
        },
        Davi: {
          totalCycles: 1,
          workoutIds: defaultWorkoutLibrary.slice(0, 2).map((workout) => workout.id),
          completed: [
            { workout: "A", workoutId: defaultWorkoutLibrary[0].id, workoutName: defaultWorkoutLibrary[0].name, date: localIsoDate(new Date(Date.now() - 5 * 86400000)) },
            { workout: "B", workoutId: defaultWorkoutLibrary[1].id, workoutName: defaultWorkoutLibrary[1].name, date: localIsoDate(new Date(Date.now() - 1 * 86400000)) },
          ],
          assignedAt: localIsoDate(new Date(Date.now() - 9 * 86400000)),
          updatedAt: new Date(Date.now() - 9 * 86400000).toISOString(),
        },
      };
      const storedPlans = window.localStorage.getItem("rpg-terra-cycle-plans");
      if (storedPlans) {
        try {
          const parsed = JSON.parse(storedPlans) as Record<string, Partial<CyclePlan>>;
          let normalized = Object.fromEntries(Object.entries(parsed).map(([name, plan]) => [name, withPrescriptionSnapshots(normalizeCyclePlan(plan))])) as CyclePlans;
          if (!window.localStorage.getItem(demoSequenceMigrationKey)) {
            normalized = Object.fromEntries(Object.entries(normalized).map(([name,plan]) => {
              const sequenceLength = demoSequenceLengths[name];
              if (!sequenceLength) return [name,plan];
              const workoutIds = defaultWorkoutLibrary.slice(0,sequenceLength).map(workout => workout.id);
              const sequenceChanged = plan.workoutIds.length !== workoutIds.length || plan.workoutIds.some((id,index) => id !== workoutIds[index]);
              return [name,{...plan,workoutIds,workoutSnapshots:sequenceChanged ? undefined : plan.workoutSnapshots,completed:sequenceChanged ? [] : plan.completed,assignedAt:sequenceChanged ? localIsoDate() : plan.assignedAt}];
            })) as CyclePlans;
            window.localStorage.setItem(demoSequenceMigrationKey,"1");
          }
          if (!window.localStorage.getItem(demoCycleMigrationKey)) {
            normalized = {
              ...normalized,
              ...Object.fromEntries(Object.entries(demoPlans).filter(([name]) => !normalized[name])),
            };
            window.localStorage.setItem(demoCycleMigrationKey, "1");
          }
          normalized = Object.fromEntries(Object.entries(normalized).map(([name, plan]) => [name, withPrescriptionSnapshots(plan)])) as CyclePlans;
          normalized = seedTestCyclePlans(normalized, prescriptionSource) as CyclePlans;
          setCyclePlans(normalized);
          window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(normalized));
        } catch {
          window.localStorage.removeItem("rpg-terra-cycle-plans");
        }
      } else {
        const seeded: CyclePlans = {
          Ana: { totalCycles: 6, workoutIds: defaultSequenceIds, completed: [{workout:"A",workoutId:defaultSequenceIds[0],workoutName:defaultWorkoutLibrary[0].name,date:localIsoDate(new Date(Date.now()-4*86400000))},{workout:"B",workoutId:defaultSequenceIds[1],workoutName:defaultWorkoutLibrary[1].name,date:localIsoDate(new Date(Date.now()-2*86400000))}], assignedAt: localIsoDate() },
          Carlos: { totalCycles: 4, workoutIds: defaultSequenceIds.slice(0,2), completed: [], assignedAt: localIsoDate() },
          Luiza: { totalCycles: 6, workoutIds: defaultSequenceIds.slice(0,2), completed: [], assignedAt: localIsoDate() },
          Marcos: { totalCycles: 5, workoutIds: defaultSequenceIds, completed: [], assignedAt: localIsoDate() },
          ...demoPlans,
        };
        const seededWithSnapshots = seedTestCyclePlans(
          Object.fromEntries(Object.entries(seeded).map(([name, plan]) => [name, withPrescriptionSnapshots(normalizeCyclePlan(plan))])) as CyclePlans,
          prescriptionSource,
        ) as CyclePlans;
        window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(seededWithSnapshots));
        window.localStorage.setItem(demoSequenceMigrationKey,"1");
        window.localStorage.setItem(demoCycleMigrationKey,"1");
        setCyclePlans(seededWithSnapshots);
      }
      const storedLoads = window.localStorage.getItem("rpg-terra-exercise-loads");
      if (storedLoads) {
        const migratedLoads = migrateLegacyExerciseLoads(JSON.parse(storedLoads), adminStudents, adminExercises) as ExerciseLoadHistory;
        setExerciseLoadHistory(migratedLoads);
        window.localStorage.setItem("rpg-terra-exercise-loads", JSON.stringify(migratedLoads));
      }
      else {
        const seededLoads: ExerciseLoadHistory = {};
        window.localStorage.setItem("rpg-terra-exercise-loads", JSON.stringify(seededLoads));
        setExerciseLoadHistory(seededLoads);
      }
    }
    readCycleData();
    const handleLocalSync = (event: Event) => {
      const message = (event as CustomEvent<TrainingSyncMessage>).detail;
      if (!message || message.type === "prescription") readCycleData();
    };
    const handleVisibility = () => { if (document.visibilityState === "visible") readCycleData(); };
    const channel = "BroadcastChannel" in window ? new BroadcastChannel(trainingSyncChannelName) : null;
    const handleChannelSync = (event: MessageEvent<TrainingSyncMessage>) => {
      if (event.data?.type === "prescription") readCycleData();
    };
    channel?.addEventListener("message", handleChannelSync);
    window.addEventListener("storage", readCycleData);
    window.addEventListener("focus", readCycleData);
    window.addEventListener(trainingSyncChannelName, handleLocalSync);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("storage", readCycleData);
      window.removeEventListener("focus", readCycleData);
      window.removeEventListener(trainingSyncChannelName, handleLocalSync);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.removeEventListener("message", handleChannelSync);
      channel?.close();
    };
  }, [adminExercises, adminStudents]);

  useEffect(() => {
    function readExerciseSubstitutions() {
      const stored = window.localStorage.getItem("rpg-terra-exercise-substitutions");
      if (!stored) {
        setExerciseSubstitutions({});
        return;
      }
      try {
        const parsed = JSON.parse(stored) as ExerciseSubstitutions;
        setExerciseSubstitutions(parsed && typeof parsed === "object" ? parsed : {});
      } catch {
        window.localStorage.removeItem("rpg-terra-exercise-substitutions");
        setExerciseSubstitutions({});
      }
    }
    readExerciseSubstitutions();
    window.addEventListener("storage", readExerciseSubstitutions);
    window.addEventListener("focus", readExerciseSubstitutions);
    return () => {
      window.removeEventListener("storage", readExerciseSubstitutions);
      window.removeEventListener("focus", readExerciseSubstitutions);
    };
  }, []);

  useEffect(() => {
    function readLog() {
      try {
        recoverPendingWorkoutCompletion(window.localStorage);
      } catch {
        setHistoryStorage("local");
      }
      const addDemoActivities = !window.localStorage.getItem(demoActivityMigrationKey);
      const stored = window.localStorage.getItem("rpg-terra-training-log");
      const today = new Date().getDate();
      const makeDates = (days: number[]) => days.filter(day => day <= today).map(day => `${monthPrefix}-${String(day).padStart(2,"0")}`);
      let nextLog: TrainingLog;
      if (stored) {
        try {
          nextLog = JSON.parse(stored) as TrainingLog;
        } catch {
          nextLog = {};
        }
      } else {
        nextLog = { Ana: makeDates([1,2,4,5,7,8,10]), Luiza: makeDates([1,3,5,7,9]), Carlos: makeDates([2,4,6,8]), Marcos: makeDates([1,4,8]) };
      }
      if (addDemoActivities) {
        if (!nextLog.Beatriz) nextLog.Beatriz = makeDates([2,4,6,8,11,13]);
        if (!nextLog.Davi) nextLog.Davi = makeDates([5,9]);
      }
      window.localStorage.setItem("rpg-terra-training-log", JSON.stringify(nextLog));
      setTrainingLog(nextLog);

      let libraryForHistory = defaultWorkoutLibrary;
      let loadsForHistory: ExerciseLoadHistory = {};
      try {
        const storedLibrary = window.localStorage.getItem("rpg-terra-workout-library");
        const parsedLibrary = storedLibrary ? JSON.parse(storedLibrary) as WorkoutTemplate[] : null;
        if (Array.isArray(parsedLibrary) && parsedLibrary.length) libraryForHistory = parsedLibrary;
      } catch { /* mantém a biblioteca padrão para recuperar registros antigos */ }
      try {
        const storedLoads = window.localStorage.getItem("rpg-terra-exercise-loads");
        if (storedLoads) loadsForHistory = JSON.parse(storedLoads) as ExerciseLoadHistory;
      } catch { /* registros antigos continuam legíveis sem a carga em cache */ }

      const storedHistory = window.localStorage.getItem("rpg-terra-workout-history");
      const historySeed = { Ana: [
        { date: "2026-07-26", completedAt: "2026-07-26T10:00:00.000Z", workoutId: defaultSequenceIds[0], workoutName: defaultWorkoutLibrary[0].name, workoutTier: defaultWorkoutLibrary[0].tier, letter: "A", sequence: "ABC", cycleNumber: 1 },
        { date: "2026-07-26", completedAt: "2026-07-26T11:30:00.000Z", workoutId: defaultSequenceIds[1], workoutName: defaultWorkoutLibrary[1].name, workoutTier: defaultWorkoutLibrary[1].tier, letter: "B", sequence: "ABC", cycleNumber: 1 },
      ] };
      let cachedHistory: WorkoutHistory;
      try {
        cachedHistory = normalizeWorkoutHistory(storedHistory ? JSON.parse(storedHistory) : historySeed, libraryForHistory, loadsForHistory);
      } catch {
        cachedHistory = normalizeWorkoutHistory(historySeed, libraryForHistory, loadsForHistory);
      }
      if (addDemoActivities) {
        const scenarioHistory = normalizeWorkoutHistory({
          Beatriz: [
            { date: localIsoDate(new Date(Date.now() - 8 * 86400000)), workoutId: defaultWorkoutLibrary[0].id, workoutName: defaultWorkoutLibrary[0].name, letter: "A", sequence: "ABCD", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)) },
            { date: localIsoDate(new Date(Date.now() - 6 * 86400000)), workoutId: defaultWorkoutLibrary[1].id, workoutName: defaultWorkoutLibrary[1].name, letter: "B", sequence: "ABCD", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)) },
            { date: localIsoDate(new Date(Date.now() - 3 * 86400000)), workoutId: defaultWorkoutLibrary[2].id, workoutName: defaultWorkoutLibrary[2].name, letter: "C", sequence: "ABCD", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)) },
          ],
          Davi: [
            { date: localIsoDate(new Date(Date.now() - 5 * 86400000)), workoutId: defaultWorkoutLibrary[0].id, workoutName: defaultWorkoutLibrary[0].name, letter: "A", sequence: "AB", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 9 * 86400000)) },
            { date: localIsoDate(new Date(Date.now() - 1 * 86400000)), workoutId: defaultWorkoutLibrary[1].id, workoutName: defaultWorkoutLibrary[1].name, letter: "B", sequence: "AB", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 9 * 86400000)) },
          ],
        }, libraryForHistory, loadsForHistory);
        cachedHistory = mergeWorkoutHistory(cachedHistory, scenarioHistory);
        window.localStorage.setItem(demoActivityMigrationKey, "1");
      }
      window.localStorage.setItem("rpg-terra-workout-history", JSON.stringify(cachedHistory));
      setWorkoutHistory(cachedHistory);

      void (async () => {
        try {
          const response = await fetch("/api/workout-history", { cache: "no-store" });
          if (!response.ok) throw new Error("Histórico indisponível");
          const payload = await response.json() as { entries?: WorkoutHistoryEntry[] };
          const remoteHistory = normalizeWorkoutHistory(payload.entries || [], libraryForHistory, loadsForHistory);
          const latestStoredHistory = window.localStorage.getItem("rpg-terra-workout-history");
          const latestLocalHistory = normalizeWorkoutHistory(
            latestStoredHistory ? JSON.parse(latestStoredHistory) : cachedHistory,
            libraryForHistory,
            loadsForHistory,
          );
          const remoteIds = new Set(flattenWorkoutHistory(remoteHistory).map((entry) => entry.id));
          const missingEntries = flattenWorkoutHistory(latestLocalHistory).filter((entry) => !remoteIds.has(entry.id));
          if (missingEntries.length) await persistWorkoutHistory(missingEntries);
          const mergedHistory = mergeWorkoutHistory(remoteHistory, latestLocalHistory);
          setWorkoutHistory(mergedHistory);
          window.localStorage.setItem("rpg-terra-workout-history", JSON.stringify(mergedHistory));
          setHistoryStorage("synced");
        } catch {
          setHistoryStorage("local");
        }
      })();
    }
    readLog();
    window.addEventListener("storage", readLog);
    window.addEventListener("focus", readLog);
    return () => { window.removeEventListener("storage", readLog); window.removeEventListener("focus", readLog); };
  }, [monthPrefix]);

  const workoutDraftDirty = Boolean(workoutDraftInitial) && JSON.stringify(workoutDraft) !== workoutDraftInitial;
  const workoutBuilderVisible = showGrimoire || workoutCreatorStandalone;
  const workoutEditLoading = Boolean(workoutCreatorStandalone && route.workoutEditId && loadedWorkoutEditId !== route.workoutEditId);

  useEffect(() => {
    if (!workoutCreatorStandalone || !route.workoutEditId || loadedWorkoutEditId === route.workoutEditId) return;
    const editId = route.workoutEditId;
    const storedLibrary = readStoredJson(
      window.localStorage.getItem("rpg-terra-workout-library"),
      workoutLibrary,
      value => Array.isArray(value) ? value as WorkoutTemplate[] : workoutLibrary,
    );
    const storedQuarantine = readStoredJson(
      window.localStorage.getItem(WORKOUT_QUARANTINE_KEY),
      workoutQuarantine,
      value => Array.isArray(value) ? value as QuarantinedWorkout[] : workoutQuarantine,
    );
    const activeWorkout = storedLibrary.find(item => item.id === editId);
    const archived = storedQuarantine.some(item => item.workout.id === editId);
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (activeWorkout) {
        const draft = JSON.parse(JSON.stringify(activeWorkout)) as WorkoutTemplate;
        setWorkoutDraft(draft);
        setWorkoutDraftInitial(JSON.stringify(draft));
        setDuplicatingWorkoutName(null);
        setWorkoutSaveNotice("");
        setWorkoutSaveAttempted(false);
      } else {
        const blockedDraft = { ...blankWorkout(), id: editId };
        setWorkoutDraft(blockedDraft);
        setWorkoutDraftInitial(JSON.stringify(blockedDraft));
        setWorkoutSaveNotice(archived
          ? "Este treino está arquivado. Restaure-o antes de editar."
          : "O treino solicitado não foi encontrado na Biblioteca.");
      }
      setLoadedWorkoutEditId(editId);
    });
    return () => { cancelled = true; };
  }, [loadedWorkoutEditId, route.workoutEditId, workoutCreatorStandalone, workoutLibrary, workoutQuarantine]);

  useEffect(() => {
    if (!workoutCreatorStandalone || !workoutDraftDirty) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [workoutCreatorStandalone, workoutDraftDirty]);

  useEffect(() => {
    if (!previewWorkout) return;
    previewCloseRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewWorkout(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [previewWorkout]);

  useEffect(() => {
    removeLegacyAchievements(window.localStorage);
    removeLegacyMenstrualData(window.localStorage);
  }, []);

  useEffect(() => {
    if (!hasUnsavedExerciseNote && !hasUnsavedPrescription) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [hasUnsavedExerciseNote, hasUnsavedPrescription]);

  useEffect(() => {
    if (!pendingPrescriptionConfirmation) return;
    prescriptionCancelRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !prescriptionConfirmationLock.current) {
        closeDialogAndRestoreFocus(() => setPendingPrescriptionConfirmation(null), prescriptionSubmitRef.current);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [pendingPrescriptionConfirmation]);

  useEffect(() => {
    if (screen !== "workout" || profileRole(student) !== "practitioner") return;
    const merged = mergeHistoricalExecutedLoads(
      exerciseLoadHistory,
      studentMemoryId,
      workoutHistory[student.name] || [],
      currentWorkout.blocks.flatMap(block => block.exercises),
    ) as ExerciseLoadHistory;
    if (merged === exerciseLoadHistory) return;
    window.localStorage.setItem("rpg-terra-exercise-loads", JSON.stringify(merged));
    const updateState = window.setTimeout(() => setExerciseLoadHistory(merged), 0);
    return () => window.clearTimeout(updateState);
  }, [currentWorkout, exerciseLoadHistory, screen, student, studentMemoryId, workoutHistory]);

  function openMasterCalendarConsultation(profileId:string,recordId:string|null=null){
    const nonce=window.crypto.randomUUID(),params=new URLSearchParams({papel:"guild-master","consulta-perfil":profileId,"consulta-chave":nonce});
    if(recordId)params.set("consulta-registro",recordId);
    const child=window.open(`${window.location.pathname}?${params.toString()}`,"_blank");if(!child)return;
    let granted=false;const receive=(event:MessageEvent)=>{if(granted||event.origin!==window.location.origin||event.source!==child||event.data?.type!==MASTER_CONSULTATION_READY||event.data?.nonce!==nonce)return;granted=true;child.postMessage({type:MASTER_CONSULTATION_GRANT,nonce,profileId,recordId},window.location.origin);window.removeEventListener("message",receive);};
    window.addEventListener("message",receive);window.setTimeout(()=>window.removeEventListener("message",receive),5000);
  }

  function chooseStudent(item: typeof sortedActiveStudents[number],source?:"master-calendar") {
    if(source==="master-calendar"){openMasterCalendarConsultation(item.id,null);return;}
    if (profileRole(item) !== "practitioner") {
      const params = new URLSearchParams({ papel: profileRole(item) });
      if (profileRole(item) === "counselor") params.set("perfil-admin", item.id);
      window.open(`${window.location.pathname}?${params.toString()}`, "_blank");
      return;
    }
    const params = new URLSearchParams({ perfil: item.id });
    window.open(`${window.location.pathname}?${params.toString()}`, "_blank");
  }

  function openTrackedWorkoutRecord(row: {profile?:{id?:string};id?:string}) {
    if (!row.profile?.id || !row.id) return;
    openMasterCalendarConsultation(row.profile.id,row.id);
  }

  function deferAchievementNotifications(){
    if(achievementNotificationBusyRef.current)return;
    setAchievementNotificationItems([]);
  }

  function confirmAchievementNotifications(openGallery=false){
    const presentedItems=achievementNotificationItems;
    if(achievementNotificationBusyRef.current||!presentedItems.length)return;
    const ownProfile=currentRole==="practitioner"&&isPractitionerTab&&routedPractitionerProfile?.id===achievementGalleryProfile?.id&&isEligibleAchievementProfile(achievementGalleryProfile);
    if(!ownProfile)return;
    achievementNotificationBusyRef.current=true;setAchievementNotificationBusy(true);
    try{
      const result=acknowledgeAchievementNotifications({storage:window.localStorage,profile:achievementGalleryProfile,eventIds:presentedItems.map(item=>item.eventId)});
      if(result.reason||result.acknowledged!==presentedItems.length)return;
      setAchievementNotificationItems([]);window.dispatchEvent(new Event(ACHIEVEMENT_NOTIFICATIONS_CHANGED_EVENT));
      if(openGallery){setScreen("workout");setProfileTab("achievements");setHighlightedHistoryId(null);}
    }finally{achievementNotificationBusyRef.current=false;setAchievementNotificationBusy(false);}
  }

  function advanceWorkoutCompletion(){
    if(completionAchievementItems.length){setCompletionPhase("celebration");return;}
    exitSession();
  }

  function confirmWorkoutAchievementCelebration(){
    if(completionPhase!=="celebration"||!completionAchievementItems.length)return;
    setCompletionAchievementItems([]);
    setCompletionPhase("summary");
    exitSession();
  }

  function submitProfilePin(candidate:string) {
    if (route.accessRole && !routedAdministrativeProfile) {
      setPinError(true);
      return;
    }
    if(candidate.length!==4||pinSubmittingRef.current)return;
    pinSubmittingRef.current=true;setPinSubmitting(true);
    setTimeout(() => {
      if (isProfilePinValid(candidate, student.pin)) {
        setPinError(false);
        if (routedAdministrativeProfile) {
          writeAccessSession(window.sessionStorage, routedAdministrativeProfile);
          const params = new URLSearchParams({ area: "treinador", papel: routedAdministrativeProfile.role });
          if (routedAdministrativeProfile.role === "counselor") {
            params.set("perfil-admin", routedAdministrativeProfile.id);
            params.set("aba", "treinos");
          }
          window.location.assign(`${window.location.pathname}?${params.toString()}`);
          return;
        }
        setProfileTab("profile");
        setScreen("workout");
      } else {
        pinSubmittingRef.current=false;setPinError(true);setPin("");setPinSubmitting(false);
      }
    },180);
  }

  function enterDigit(digit:string){
    if(pin.length>=4||pinSubmittingRef.current)return;
    const next=pin+digit;setPinError(false);setPin(next);
    if(next.length===4)submitProfilePin(next);
  }

  function enterAssistedMode(candidate=masterPin){
    if(masterPinSubmittingRef.current||candidate.length!==4||!assistedTargetProfile)return;
    const attempt=readAssistedAttemptState(window.sessionStorage);
    if(attempt.blocked){setMasterPin("");setMasterPinMessage("Aguarde alguns instantes antes de tentar novamente.");return;}
    masterPinSubmittingRef.current=true;setMasterPinSubmitting(true);
    window.setTimeout(()=>{
      if(isProfilePinValid(candidate,guildMasterProfile.pin)){
        const context=assistedAccessContext({authorizer:guildMasterProfile,target:assistedTargetProfile,validated:true});
        clearAssistedAttempts(window.sessionStorage);
        setMasterPin("");setMasterPinMessage("");setMasterPinSubmitting(false);setAssistedAccess(context);setProfileTab("profile");setShowAdmin(assistedTargetProfile.role==="counselor"?true:null);setScreen("workout");return;
      }
      const failed=recordAssistedFailure(window.sessionStorage);
      masterPinSubmittingRef.current=false;setMasterPin("");setMasterPinSubmitting(false);setMasterPinMessage(failed.blocked?"Muitas tentativas. Aguarde alguns instantes e tente novamente.":"Não foi possível autorizar o acesso.");
    },180);
  }

  function changeMasterPin(value:string){setMasterPin(numericPin(value));setMasterPinMessage("");}

  function leavePinScreen(){
    pinSubmittingRef.current=false;masterPinSubmittingRef.current=false;
    setPin("");setPinError(false);setPinSubmitting(false);setMasterPin("");setMasterPinMessage("");setMasterPinSubmitting(false);setAssistedAccess(null);setScreen("select");
  }

  function exitSession() {
    if (adminTab === "workouts" && !confirmPrescriptionExit()) return;
    setAssistedAccess(null);
    setMasterPin("");
    setMasterPinMessage("");
    pinSubmittingRef.current=false;masterPinSubmittingRef.current=false;
    if (route.accessRole) {
      clearAccessSession(window.sessionStorage);
      window.location.assign(window.location.pathname);
      return;
    }
    if (isPractitionerTab || trainerStandalone) {
      if (trainerStandalone) clearAccessSession(window.sessionStorage);
      window.close();
      return;
    }
    setPin("");
    setDoneBlocks([]);
    setExerciseEdit(null);
    setScreen("select");
  }

  function openPractitionerRegistration(profile?: AdminStudent) {
    if (!canManagePractitionerRegistration(practitionerRegistrationAccess)) return;
    setPractitionerDraft(practitionerRegistrationDraft(profile || null, teachers));
    setPractitionerFormErrors({});
    setShowNewPractitioner(true);
    window.setTimeout(() => practitionerNameInput.current?.focus(), 0);
  }

  function closePractitionerRegistration() {
    if (practitionerSavingRef.current) return;
    setShowNewPractitioner(false);
    setPractitionerFormErrors({});
    window.setTimeout(() => practitionerModalOpener.current?.focus(), 0);
  }

  function openPractitionerPinDialog(profile: AdminStudent, opener: HTMLButtonElement) {
    if (!canManagePractitionerRegistration(practitionerRegistrationAccess) || !profile.active || profile.quarantined) return;
    pinEditOpener.current = opener;
    setPinEditingId(profile.id);
    setPinDraft({ pin: "", confirmation: "" });
    setPinEditErrors({});
    window.setTimeout(() => pinEditFirstInput.current?.focus(), 0);
  }

  function closePractitionerPinDialog() {
    setPinEditingId(null);
    setPinDraft({ pin: "", confirmation: "" });
    setPinEditErrors({});
    window.setTimeout(() => pinEditOpener.current?.focus(), 0);
  }

  function handlePractitionerPinDialogKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") { event.preventDefault(); closePractitionerPinDialog(); return; }
    if (event.key !== "Tab") return;
    const controls = [...(pinEditDialog.current?.querySelectorAll<HTMLElement>('input:not(:disabled), button:not(:disabled)') || [])];
    if (!controls.length) return;
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function savePractitionerPin(event: React.FormEvent) {
    event.preventDefault();
    if (!pinEditingId) return;
    const result = preparePractitionerPinChange({ access: practitionerRegistrationAccess, profiles: adminStudents, practitionerId: pinEditingId, pin: pinDraft.pin, confirmation: pinDraft.confirmation });
    if (!result.ok || !result.profiles) {
      setPinEditErrors(result.errors || { form: "Não foi possível alterar o PIN." });
      window.setTimeout(() => (result.errors?.confirmation ? pinEditDialog.current?.querySelector<HTMLInputElement>('#pin-edit-confirmation') : pinEditFirstInput.current)?.focus(), 0);
      return;
    }
    setAdminStudents(current => {
      const latest = preparePractitionerPinChange({ access: practitionerRegistrationAccess, profiles: current, practitionerId: pinEditingId, pin: pinDraft.pin, confirmation: pinDraft.confirmation });
      return latest.ok && latest.profiles ? latest.profiles as AdminStudent[] : current;
    });
    closePractitionerPinDialog();
  }

  function addStudent(event: React.FormEvent) {
    event.preventDefault();
    if (practitionerSavingRef.current) return;
    practitionerSavingRef.current = true;
    setPractitionerSaving(true);
    try {
      const input = { access: practitionerRegistrationAccess, draft: practitionerDraft, profiles: adminStudents, teachers, today: civilToday() };
      const result = practitionerDraft.id
        ? preparePractitionerRegistrationEdit(input)
        : preparePractitionerRegistration({ ...input, createId: () => createId("practitioner") });
      if (!result.ok) { setPractitionerFormErrors(result.errors || { form: "Não foi possível salvar." }); return; }
      if (result.changed === false) { setShowNewPractitioner(false); setPractitionerFormErrors({}); window.setTimeout(() => practitionerModalOpener.current?.focus(), 0); return; }
      const profilesKey = "rpg-terra-practitioners";
      const previousProfiles = window.localStorage.getItem(profilesKey);
      const previousTeachers = window.localStorage.getItem(TEACHERS_STORAGE_KEY);
      try {
        window.localStorage.setItem(profilesKey, JSON.stringify(result.profiles));
        if (result.teachersChanged) window.localStorage.setItem(TEACHERS_STORAGE_KEY, JSON.stringify(result.teachers));
        if (!practitionerDraft.id && result.profile) {
          const baseline = initializeXpRewardBaseline({ storage: window.localStorage, profile: result.profile, sources: { workout: [], automatic: [], special: [] } });
          if (baseline.compatible !== true || baseline.written !== true) throw new Error("xp-baseline-write-failed");
        }
      } catch (error) {
        if (previousProfiles === null) window.localStorage.removeItem(profilesKey); else window.localStorage.setItem(profilesKey, previousProfiles);
        if (result.teachersChanged) { if (previousTeachers === null) window.localStorage.removeItem(TEACHERS_STORAGE_KEY); else window.localStorage.setItem(TEACHERS_STORAGE_KEY, previousTeachers); }
        throw error;
      }
      emitStoredState(profilesKey);
      if (result.teachersChanged) emitStoredState(TEACHERS_STORAGE_KEY);
      setShowNewPractitioner(false);
      setPractitionerFormErrors({});
      window.setTimeout(() => practitionerModalOpener.current?.focus(), 0);
    } catch {
      setPractitionerFormErrors({ form: "Não foi possível persistir o perfil. Tente novamente." });
    } finally { practitionerSavingRef.current = false; setPractitionerSaving(false); }
  }

  function resetTeacherDraft() {
    setTeacherDraft({ id: "", name: "", presentation: "Conselheira", avatarSrc: COUNSELOR_AVATARS[0].path, practitionerIds: [] });
    window.setTimeout(() => teacherNameRef.current?.focus(), 0);
  }

  function toggleTeacherPractitioner(practitionerId: string) {
    if (!teacherDraft.practitionerIds.includes(practitionerId)) {
      const previous = activeCounselorsForPractitioner(teachers, practitionerId).filter((item: TeacherProfile) => item.id !== teacherDraft.id);
      if (previous.length) {
        const student = adminStudents.find(item => item.id === practitionerId);
        const destination = teacherDraft.name.trim() || "este novo professor";
        if (!window.confirm("Transferir " + (student?.name || "praticante") + " de " + previous.map((item: TeacherProfile) => item.name).join(" e ") + " para " + destination + "? A mudança ocorrerá somente ao salvar.")) return;
      }
    }
    setTeacherDraft(current => ({
      ...current,
      practitionerIds: current.practitionerIds.includes(practitionerId)
        ? current.practitionerIds.filter(id => id !== practitionerId)
        : [...current.practitionerIds, practitionerId],
    }));
  }

  function saveTeacher(event: React.FormEvent) {
    event.preventDefault();
    if (currentRole !== "guild-master" || !trainerAuthorized) return;
    const unresolved = teacherDraft.practitionerIds.filter(id => activeCounselorsForPractitioner(teachers, id).some((owner: TeacherProfile) => owner.id !== teacherDraft.id));
    if (unresolved.length && !window.confirm("Confirmar transferencia exclusiva de " + unresolved.map(id => adminStudents.find(item => item.id === id)?.name || id).join(", ") + " para " + (teacherDraft.name.trim() || "este professor") + "?")) return;
    if (teacherDraft.id) {
      setTeachers(updateTeacherProfile(teachers, teacherDraft.id, teacherDraft, currentRole));
    } else {
      const created = createTeacherProfile(teacherDraft, () => createId("counselor"), currentRole);
      if (!created) return;
      setTeachers(addTeacherProfile(teachers, created));
    }
    resetTeacherDraft();
  }

  function editTeacher(teacher: TeacherProfile) {
    if (currentRole !== "guild-master") return;
    setTeacherDraft({ id: teacher.id, name: teacher.name, presentation: teacher.presentation, avatarSrc: teacher.avatarSrc, practitionerIds: [...teacher.practitionerIds] });
  }

  function requestTeacherAction(teacherId: string, action: "quarantine" | "restore" | "permanent") {
    if (currentRole !== "guild-master" || !trainerAuthorized) return;
    const teacher = teachers.find(item => item.id === teacherId);
    if (!teacher || (action === "quarantine" ? teacher.quarantined : !teacher.quarantined)) return;
    setTeacherDeleteConfirmation("");
    setPendingTeacherAction({ id: teacherId, action, step: "initial" });
  }

  function confirmTeacherAction() {
    if (!pendingTeacherAction || teacherActionBusy || currentRole !== "guild-master" || !trainerAuthorized) return;
    setTeacherActionBusy(true);
    try {
      if (pendingTeacherAction.action === "quarantine") {
        setTeachers(quarantineTeacher(teachers, pendingTeacherAction.id, currentRole, new Date().toISOString()));
      } else if (pendingTeacherAction.action === "restore") {
        setTeachers(restoreTeacher(teachers, pendingTeacherAction.id, currentRole));
      } else {
        setTeachers(permanentlyDeleteTeacher(teachers, pendingTeacherAction.id, teacherDeleteConfirmation, currentRole));
      }
      if (teacherDraft.id === pendingTeacherAction.id) setTeacherDraft({ id: "", name: "", presentation: "Conselheira", avatarSrc: COUNSELOR_AVATARS[0].path, practitionerIds: [] });
      setPendingTeacherAction(null);
      setTeacherDeleteConfirmation("");
    } finally {
      setTeacherActionBusy(false);
    }
  }

  function addExercise(event: React.FormEvent) {
    event.preventDefault();
    const validation=validateCatalogExercise(newExercise,adminExercises,exerciseQuarantine);
    if(!validation.valid){setExerciseLibraryNotice(validation.reason==="duplicate"?`Já existe o exercício ${validation.conflict.name}.`:"Preencha nome, lateralidade e tipo de medida corretamente.");return;}
    const now=new Date().toISOString();
    setAdminExercises([...adminExercises,{...newExercise,id:createId("catalog-exercise"),name:newExercise.name.trim().replace(/\s+/g," "),instruction:String(newExercise.instruction||"").trim(),prescriptionUnit:newExercise.measureType==="time"?"s":newExercise.measureType==="distance"?"m":"rep",createdAt:now,updatedAt:now} as AdminExercise]);
    setNewExercise(blankAdminExercise()); setExerciseFormResetKey(key=>key+1); setExerciseLibraryNotice("Exercício salvo na Biblioteca.");
  }

  function saveAdminExerciseEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editingAdminExercise) return;
    const validation=validateCatalogExercise(editingAdminExercise,adminExercises,exerciseQuarantine,editingAdminExercise.id);
    if(!validation.valid){setExerciseLibraryNotice(validation.reason==="duplicate"?`Já existe o exercício ${validation.conflict.name}.`:"Revise os campos obrigatórios e a instrução.");return;}
    setAdminExercises(adminExercises.map(item => item.id === editingAdminExercise.id ? {
      ...editingAdminExercise,
      name: editingAdminExercise.name.trim().replace(/\s+/g," "), instruction:String(editingAdminExercise.instruction||"").trim(), prescriptionUnit:editingAdminExercise.measureType==="time"?"s":editingAdminExercise.measureType==="distance"?"m":"rep", updatedAt:new Date().toISOString(),
    } : item));
    setEditingAdminExercise(null); setExerciseLibraryNotice("Exercício atualizado.");
  }

  function confirmExerciseRemoval() {
    if (!pendingExerciseRemoval) return;
    const result=quarantineExercise(adminExercises,exerciseQuarantine,pendingExerciseRemoval.id,new Date().toISOString());
    if(result.applied){commitExerciseCatalogTransfer(window.localStorage,result.active,result.quarantine);emitStoredState(EXERCISE_CATALOG_KEY);emitStoredState(EXERCISE_QUARANTINE_KEY);setExerciseLibraryNotice("Exercício enviado para a quarentena; referências existentes foram preservadas.");}
    setPendingExerciseRemoval(null);
  }

  function duplicateAdminExercise(exercise:AdminExercise){const copy=duplicateCatalogExercise(adminExercises,exercise,()=>createId("catalog-exercise"));setAdminExercises([...adminExercises,copy]);setExerciseLibraryNotice(`${copy.name} foi criado.`);}
  function restoreAdminExercise(id:string){const result=restoreExercise(adminExercises,exerciseQuarantine,id);if(result.applied){commitExerciseCatalogTransfer(window.localStorage,result.active,result.quarantine);emitStoredState(EXERCISE_CATALOG_KEY);emitStoredState(EXERCISE_QUARANTINE_KEY);setExerciseLibraryNotice("Exercício restaurado com o mesmo ID.");}else setExerciseLibraryNotice(`Restauração bloqueada: já existe ${result.conflict?.name||"um exercício equivalente"}.`);}
  function exerciseReferences(id:string){return exerciseReferenceLocations(id,{"Biblioteca de Treinos":workoutLibrary,"Treinos em quarentena":workoutQuarantine,"Prescrições atuais":cyclePlans,"Adaptações individuais":exerciseSubstitutions,"Memória de cargas":exerciseLoadHistory,"Snapshots e histórico":workoutHistory});}
  function deleteQuarantinedExercise(){if(!pendingExercisePermanentDelete)return;const refs=exerciseReferences(pendingExercisePermanentDelete);const result=permanentlyDeleteExercise(exerciseQuarantine,pendingExercisePermanentDelete,exerciseDeleteConfirmation,refs);if(result.applied){setExerciseQuarantine(result.quarantine);setExerciseLibraryNotice("Exercício excluído definitivamente.");setPendingExercisePermanentDelete(null);setExerciseDeleteConfirmation("");}else setExerciseLibraryNotice(result.reason==="in-use"?`Exclusão bloqueada: usado em ${refs.join(", ")}.`:"Digite excluir para confirmar.");}
  function toggleExerciseFilter(type:keyof typeof exerciseFilters,id:string){setExerciseFilters(current=>({...current,[type]:current[type].includes(id)?current[type].filter(item=>item!==id):[...current[type],id]}));}
  function manageExerciseFilter(type:ExerciseFilterType,action:"add"|"rename"|"archive"|"restore"|"delete",option?:ExerciseFilterOption){if(action==="delete"&&!window.confirm(`Excluir definitivamente a opção ${option?.label}?`))return;const label=action==="add"||action==="rename"?window.prompt(action==="add"?"Nome da nova opção":"Novo nome",option?.label||""):undefined;if((action==="add"||action==="rename")&&!label)return;const payload={id:option?.id||createId(`exercise-${type}`),label};const result=mutateFilterOption(exerciseFilterOptions,type,action,payload,adminExercises,exerciseQuarantine);if(result.applied){setExerciseFilterOptions(result.options as ExerciseFilterOptions);setExerciseLibraryNotice("Opções de filtro atualizadas.");}else setExerciseLibraryNotice(result.reason==="in-use"?`Exclusão bloqueada: ${result.usage} exercício(s) utilizam esta opção.`:result.reason==="duplicate"?"Já existe uma opção com nome equivalente.":"Não foi possível alterar a opção.");}

  function resetExerciseListView() {
    setExerciseSortMode("alphabetical");
    setExerciseSearch(""); setExerciseFilters({equipment:[],movementPattern:[],category:[],achievementFamily:[]});
  }

  function closeTrainerArea() {
    if (adminTab === "workouts" && !confirmPrescriptionExit()) return;
    if (trainerStandalone) {
      window.close();
      return;
    }
    resetExerciseListView();
    setEditingAdminExercise(null);
    setPendingExerciseRemoval(null);
    setShowAdmin(false);
  }

  function confirmPrescriptionExit() {
    return !hasUnsavedPrescription || window.confirm("Há alterações não salvas na prescrição. Deseja sair desta área?");
  }
  function changeTrainerTab(tab: typeof adminTab) {
    if (tab !== "workouts" && adminTab === "workouts" && !confirmPrescriptionExit()) return;
    setAdminTab(tab);
  }
  function openExerciseAdminTab() {
    if (adminTab === "workouts" && !confirmPrescriptionExit()) return;
    resetExerciseListView();
    setAdminTab("exercises");
  }

  function openWorkoutAdminTab() {
    const selectedStudent = prescriptionStudents.some((item) => item.name === cyclePrescription.student)
      ? cyclePrescription.student
      : prescriptionStudents[0]?.name || "";
    setAdminTab("workouts");
    selectPrescriptionStudent(selectedStudent);
  }

  function changeMasterAchievementCatalog(request:{definitionId:string;action:"edit"|"milestones"|"archive"|"restore";changes?:Record<string,unknown>;confirmed?:boolean}) {
    if(currentRole!=="guild-master"||!trainerAuthorized)return{ok:false,message:"Acesso negado: somente o Mestre pode administrar conquistas."};
    const read=readAchievementCatalogForLibrary(window.localStorage);
    if(!read.compatible)return{ok:false,message:"O catálogo armazenado é incompatível e foi preservado sem alterações."};
    const change=prepareAchievementCatalogChange({role:currentRole,catalog:read.catalog,...request});
    if(!change.applied){
      const messages:Record<string,string>={"name-invalid":"Informe um nome válido.","description-invalid":"Informe uma descrição válida.","display-order-conflict":"Esta ordem já pertence a outra conquista.","milestones-invalid":"Os marcos devem ser positivos, únicos e estar em ordem crescente.","definition-invalid":"Revise os valores: os marcos devem ser positivos, únicos e crescentes.","catalog-invalid":"A alteração deixaria o catálogo inválido.","awaiting-protected":"Café e Chá permanecem bloqueados até existir uma fonte oficial.",unchanged:"Nenhuma alteração para salvar."};
      return{ok:false,message:messages[change.reason||""]||"Não foi possível aplicar esta alteração."};
    }
    const persisted=persistAchievementCatalogChange(window.localStorage,read,change);
    if(!persisted.written)return{ok:false,message:persisted.reason==="unchanged"?"Nenhuma alteração para salvar.":"O catálogo não pôde ser salvo e permaneceu intacto."};
    setMasterAchievementCatalog(persisted.catalog);
    const message=request.action==="archive"?"Conquista arquivada com o mesmo ID.":request.action==="restore"?"Conquista restaurada com o mesmo ID.":request.action==="milestones"?"Marcos atualizados no catálogo oficial.":"Conquista atualizada no catálogo oficial.";
    return{ok:true,message};
  }

  function historyForCompletion(completion: CycleCompletion, completionIndex: number) {
    if (completion.historyEntryId) {
      const exactEntry = studentWorkoutHistory.find((entry) => entry.id === completion.historyEntryId);
      if (exactEntry) return exactEntry;
    }

    const matchingEntries = studentWorkoutHistory
      .filter((entry) => entry.date === completion.date && entry.letter === completion.workout && (!completion.workoutId || entry.workoutId === completion.workoutId))
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    const previousMatches = studentCycle.completed.slice(0, completionIndex).filter((item) =>
      item.date === completion.date && item.workout === completion.workout && (!completion.workoutId || item.workoutId === completion.workoutId),
    ).length;
    return matchingEntries[previousMatches] || matchingEntries[0] || null;
  }

  function openCompletedWorkoutRecord(completion: CycleCompletion, completionIndex: number) {
    const entry = historyForCompletion(completion, completionIndex);
    setPendingHistoryDelete(null);
    setProfileTab("history");
    if (!entry) {
      setHighlightedHistoryId(null);
      setHistoryNotice("O treino foi concluído, mas o registro detalhado desta sessão ainda não está disponível.");
      return;
    }
    setHighlightedHistoryId(entry.id);
    setHistoryNotice(`Registro de ${new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR")} aberto a partir do ciclo de treino.`);
  }

  function chooseProjectedWorkout(workoutId: string) {
    if (!workoutSelectionProfile) return;
    const access = {
      role: currentRole,
      authenticated: screen === "workout" && !assistedAccessInvalid && routedPractitionerProfile?.id === workoutSelectionProfile.id,
      sessionPractitionerId: routedPractitionerProfile?.id,
      targetPractitionerId: workoutSelectionProfile.id,
    };
    if (!canChooseOwnWorkout(access)) return;
    try {
      const storedPlans = readStoredJson(
        window.localStorage.getItem("rpg-terra-cycle-plans"),
        cyclePlans,
        value => value && typeof value === "object" ? value as CyclePlans : {},
      );
      const storedPlan = normalizeCyclePlan(storedPlans[student.name]);
      const result = prepareFreeWorkoutSelection({ access, profile:workoutSelectionProfile, plan:storedPlan, workoutId });
      if (!result.applied) {
        if (result.reason === "unchanged") setProfileTab("training");
        else if (result.reason === "cycle-complete") setCompletionNotice("Este ciclo já foi concluído.");
        return;
      }
      const nextPlans = { ...storedPlans, [student.name]:result.plan } as CyclePlans;
      window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(nextPlans));
      setCyclePlans(nextPlans);
      setCompletionNotice("");
      setProfileTab("training");
    } catch {
      setCompletionNotice("Não foi possível guardar a escolha. O ciclo permaneceu intacto.");
    }
  }

  async function completeWorkout() {
    if (!showWorkoutCompletionConfirmation) return;
    if (blockCompletion.kind === "empty") return;
    const executionId = currentWorkoutSession.executionId;
    if (completedWorkoutSessions.current.has(executionId)) return;
    completedWorkoutSessions.current.add(executionId);
    setWorkoutCompletionSubmitting(true);
    setCompletionNotice("");
    setCompletionAchievementItems([]);
    setCompletionPhase("summary");
    setLastXpReward({workout:0,achievements:0,total:0});
    const today = localIsoDate();
    const completedAt = new Date().toISOString();
    try {
      const storedLog = readStoredJson(window.localStorage.getItem("rpg-terra-training-log"), trainingLog, value => value && typeof value === "object" ? value as TrainingLog : {});
      const storedHistory = normalizeWorkoutHistory(
        readStoredJson(window.localStorage.getItem("rpg-terra-workout-history"), workoutHistory, value => value),
        workoutLibrary,
        exerciseLoadHistory,
      );
      const storedPlans = readStoredJson(window.localStorage.getItem("rpg-terra-cycle-plans"), cyclePlans, value => value && typeof value === "object" ? value as CyclePlans : {});
      const currentPlan = normalizeCyclePlan(storedPlans[student.name]);
      const achievementProfile = "id" in student ? adminStudents.find(item => item.id === student.id) : undefined;
      if(isEligibleAchievementProfile(achievementProfile)){
        const inventory=readAutomaticAchievementInventory(window.localStorage,achievementProfile).inventory;
        initializeXpRewardBaseline({storage:window.localStorage,profile:achievementProfile,sources:{workout:Object.values(storedHistory).flat().filter((entry:any)=>entry?.studentId===achievementProfile!.id),automatic:inventory?.items||[]}});
      }
      const result = createWorkoutCompletion({
        studentName: student.name,
        workout: currentWorkout,
        workoutTier: currentWorkoutTier,
        plan: currentPlan,
        letter: workoutLetters[currentPlan.completed.length % Math.max(1, currentPlan.workoutIds.length)],
        sequence: sequenceLabel(currentPlan.workoutIds.length),
        date: today,
        completedAt,
        blocks: snapshotWorkoutBlocks(currentWorkout, studentMemoryId, exerciseLoadHistory, storedHistory[student.name] || [], pendingLoads,adminExercises),
        trainingLog: storedLog,
        workoutHistory: storedHistory,
        cyclePlans: storedPlans,
        executionId,
        practitionerId:achievementProfile?.id,
        allowCompletedCycleRepeat:isAuthorizedTestAchievementProfile(achievementProfile),
        prescriptionSignature:workoutPrescriptionSignature(achievementProfile?.id,currentPlan),
        expectedCompletedCount:studentCycle.completed.length,
        hadCoffee,
        hadTea,
        completedBlockIds: blockCompletion.completedBlockIds,
      });
      if (!result.applied) {
        completedWorkoutSessions.current.delete(executionId);
        setWorkoutCompletionSubmitting(false);
        setCompletionNotice(result.reason === "cycle-complete"
          ? "Este ciclo já foi concluído."
          : result.reason === "stale-workout"
            ? "A prescrição avançou em outra aba. Reabra o treino atual antes de concluir."
            : "Esta conclusão já foi registrada.");
        return;
      }
      const completedExercises = blockCompletion.completedBlocks.flatMap(block => block.exercises);
      const completedExerciseIds = new Set(completedExercises.map(exercise => canonicalExerciseId(exercise)));
      const completedPendingLoads = Object.fromEntries(Object.entries(pendingLoads).filter(([exerciseId]) => completedExerciseIds.has(exerciseId)));
      const nextLoadHistory = commitExecutedLoads(
        exerciseLoadHistory,
        studentMemoryId,
        completedPendingLoads,
        completedExercises,
        today,
      ) as ExerciseLoadHistory;
      commitWorkoutCompletion(window.localStorage, result, nextLoadHistory);
      try {
        if (isEligibleAchievementProfile(achievementProfile)) {
          let sources=specialNotificationSources;
          try{const loaded=await specialGrantRepository.notificationSourcesForProfile({profile:achievementProfile});if(loaded.authorized){sources={definitions:loaded.definitions,grants:loaded.grants};setSpecialNotificationSources(sources);}}catch{/* a linha de base automática ainda pode ser estabelecida */}
          const before=readAutomaticAchievementInventory(window.localStorage,achievementProfile);
          initializeAchievementNotificationBaseline({storage:window.localStorage,profile:achievementProfile,inventory:before.inventory,specialDefinitions:sources.definitions,specialGrants:sources.grants});
          const catalog=(()=>{const read=readAchievementCatalogForLibrary(window.localStorage);return read.compatible?read.catalog:INITIAL_ACHIEVEMENT_CATALOG;})();
          const completionAchievements=isAuthorizedTestAchievementProfile(achievementProfile)?processTestAchievementCompletion({
            storage: window.localStorage,
            profile: achievementProfile,
            completionResult: result,
            history: result.workoutHistory,
            catalog,
            exerciseCatalog: adminExercises,
          }):isEligibleRealAchievementProfile(achievementProfile)?processRealAchievementCompletion({
            storage: window.localStorage,
            profile: achievementProfile,
            access: {
              role: currentRole,
              authenticated: screen === "workout" && !assistedAccessInvalid && routedPractitionerProfile?.id === achievementProfile?.id,
              sessionPractitionerId: routedPractitionerProfile?.id,
              targetPractitionerId: achievementProfile?.id,
            },
            completionResult: result,
            history: result.workoutHistory,
            catalog,
            exerciseCatalog: adminExercises,
          }):null;
          const after=readAutomaticAchievementInventory(window.localStorage,achievementProfile);
          const celebrationItems=buildWorkoutAchievementCelebration({profile:achievementProfile,beforeInventory:before.inventory,completionInventory:completionAchievements?.inventory,catalog}) as AchievementNotificationView[];
          const xpResult=reconcileXpRewardsFromBaseline({storage:window.localStorage,profile:achievementProfile,baselineSources:{workout:Object.values(storedHistory).flat().filter((entry:any)=>entry?.studentId===achievementProfile!.id),automatic:before.inventory?.items||[]},sources:{workout:Object.values(result.workoutHistory).flat().filter((entry:any)=>entry?.studentId===achievementProfile!.id),automatic:after.inventory?.items||[]}});
          if(xpResult.profiles)setAdminStudents(xpResult.profiles as AdminStudent[]);
          const achievementXp=xpResult.bySource?.automatic||0,workoutXp=XP_REWARDS.workout;
          setLastXpReward({workout:workoutXp,achievements:achievementXp,total:workoutXp+achievementXp});
          const reconciled=reconcileAchievementNotifications({storage:window.localStorage,profile:achievementProfile,inventory:after.inventory,specialDefinitions:sources.definitions,specialGrants:sources.grants});
          const queue=buildAchievementNotificationQueue({profile:achievementProfile,events:reconciled.pending,inventory:after.inventory,catalog,specialDefinitions:sources.definitions,specialGrants:sources.grants});
          const rewardedProfile=xpResult.profiles?.find((item:any)=>item.id===achievementProfile!.id)||achievementProfile,rewardIds=new Set((rewardedProfile as any).xpRewardIds||[]),activeSpecialRewardIds=new Set((rewardedProfile as any).activeSpecialXpRewardIds||[]);
          const presentedQueue=queue.map((item:any)=>({...item,xpBonus:item.source==="automatic"&&rewardIds.has(automaticAchievementXpRewardId(achievementProfile!.id,item.sourceId))?XP_REWARDS.automaticAchievement:item.source==="special"&&activeSpecialRewardIds.has(specialAchievementXpRewardId(achievementProfile!.id,item.sourceId))?XP_REWARDS.specialAchievement:0})) as AchievementNotificationView[];
          setAchievementNotificationItems(presentedQueue);
          setCompletionAchievementItems(celebrationItems.map(item=>({...item,xpBonus:XP_REWARDS.automaticAchievement})));
          window.dispatchEvent(new Event(ACHIEVEMENT_NOTIFICATIONS_CHANGED_EVENT));
        }
      } catch { /* conclusão principal já confirmada; hidratação posterior pode recuperar */ }
      setTrainingLog(result.trainingLog);
      setWorkoutHistory(result.workoutHistory as WorkoutHistory);
      setCyclePlans(result.cyclePlans as CyclePlans);
      setExerciseLoadHistory(nextLoadHistory);
      void persistWorkoutHistory([result.entry as WorkoutHistoryEntry]).then(() => setHistoryStorage("synced")).catch(() => setHistoryStorage("local"));
      setLastCompletedWorkout(currentWorkout.name);
      setWorkoutSession({signature:"",executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null});
      setShowWorkoutCompletionConfirmation(false);
      setWorkoutCompletionSubmitting(false);
      setScreen("complete");
    } catch {
      completedWorkoutSessions.current.delete(executionId);
      setWorkoutCompletionSubmitting(false);
      setCompletionNotice("Não foi possível salvar a conclusão. Nenhum progresso foi confirmado; tente novamente.");
    }
  }

  function abandonWorkout() {
    setWorkoutSession({signature:"",executionId:createId("workout-session"),doneBlocks:[],editingLoad:null,loadDraft:"",pendingLoads:{},exerciseEdit:null});
    setHadCoffee(false);
    setHadTea(false);
    setShowWorkoutCompletionConfirmation(false);
    setCompletionNotice("");
    setScreen("select");
  }

  async function deleteWorkoutHistoryEntry(entry: WorkoutHistoryEntry) {
    if (historyDeleteBusy || pendingHistoryDelete !== entry.id || historyDeleteStep !== "final" || !matchesPermanentDeleteConfirmation(historyDeleteConfirmation)) return;
    setHistoryNotice("");
    setHistoryDeleteBusy(true);
    try {
      const response = await fetch(`/api/workout-history?id=${encodeURIComponent(entry.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("delete failed");
      const nextEntries = (workoutHistory[entry.studentName] || []).filter((item) => item.id !== entry.id);
      const nextHistory = { ...workoutHistory, [entry.studentName]: nextEntries };
      setWorkoutHistory(nextHistory);
      window.localStorage.setItem("rpg-terra-workout-history", JSON.stringify(nextHistory));
      setPendingHistoryDelete(null);
      setHistoryDeleteStep("initial");
      setHistoryDeleteConfirmation("");
      if (highlightedHistoryId === entry.id) setHighlightedHistoryId(null);
      setHistoryNotice("Registro excluído. A prescrição atual e o XP não foram alterados.");
      setHistoryStorage("synced");
    } catch {
      setHistoryNotice("Não foi possível excluir agora. O registro continua preservado.");
    } finally {
      setHistoryDeleteBusy(false);
    }
  }

  function loadHistoryForExercise(exercise: WorkoutExercise) {
    const exerciseId = canonicalExerciseId(exercise);
    const history = exerciseLoadHistory[studentMemoryId]?.[exerciseId] || [];
    const currentRecordIds = currentExecutionLoadRecords.current[currentWorkoutSession.executionId]?.[exerciseId] || [];
    return previousExecutionLoads(history, currentRecordIds) as ExerciseLoadHistory[string][string];
  }

  function preferredExerciseLoad(exercise: WorkoutExercise) {
    const exerciseId = canonicalExerciseId(exercise);
    if (Object.hasOwn(pendingLoads, exerciseId)) return pendingLoads[exerciseId];
    return lastExecutedLoad(exerciseLoadHistory, studentMemoryId, exercise)
      || latestExecutedLoadFromHistory(studentWorkoutHistory, exercise);
  }

  function saveExerciseLoad(exercise: WorkoutExercise, loadReference: string, stripId: string) {
    if (!executionLoadSubmissionAllowed(loadDraft, validateExerciseLoadNumber(loadDraft), loadSubmissionRef.current)) return;
    loadSubmissionRef.current=true;
    try {
      if (!loadDraft.trim()) {
        setPendingLoads(current => stageExecutedLoad(current, exercise, ""));
        setEditingLoad(null);
        return;
      }
      const value = replaceExerciseLoadNumber(loadReference, loadDraft);
      if (!value) return;
      const recordedAt = new Date().toISOString();
      const nextLoadHistory = recordExecutedLoad(exerciseLoadHistory, studentMemoryId, exercise, value, recordedAt) as ExerciseLoadHistory;
      const exerciseId = canonicalExerciseId(exercise);
      const executionRecords = currentExecutionLoadRecords.current[currentWorkoutSession.executionId] || {};
      const currentRecordIds = executionRecords[exerciseId] || [];
      currentExecutionLoadRecords.current[currentWorkoutSession.executionId] = { ...executionRecords, [exerciseId]: [...currentRecordIds, `recorded:${recordedAt}`] };
      window.localStorage.setItem("rpg-terra-exercise-loads", JSON.stringify(nextLoadHistory));
      setExerciseLoadHistory(nextLoadHistory);
      setPendingLoads(current => stageExecutedLoad(current, exercise, value));
      setEditingLoad(null);
      setLoadFocusRequest({ stripId, requestId:createId("load-focus") });
    } finally {
      queueMicrotask(() => { loadSubmissionRef.current=false; });
    }
    setLoadDraft("");
  }

  function openExerciseEditor(blockId: string, exercise: WorkoutExercise) {
    setEditingLoad(null);
    setLoadDraft("");
    setExerciseMasterPin("");
    setExerciseMasterPinError(false);
    setExerciseMasterAuthorized(false);
    setExerciseEdit({
      step: "first-confirmation",
      workoutId: currentWorkout.id,
      blockId,
      original: { ...exercise },
      draft: { ...exercise },
    });
  }

  function noteKeyFor(blockId: string, exerciseId: string) {
    return exerciseNoteKey({
      practitionerId: studentMemoryId,
      prescriptionId: studentPrescriptionSignature,
      workoutId: baseCurrentWorkout.id,
      blockId,
      exerciseSlotId: exerciseId,
    });
  }

  function openExerciseNote(noteKey: string) {
    setExerciseNoteDrafts(current => ({ ...current, [noteKey]: exerciseNoteFor(exerciseNotes, noteKey) }));
    setEditingExerciseNotes(current => current.includes(noteKey) ? current : [...current, noteKey]);
  }

  function closeExerciseNote(noteKey: string) {
    const saved = exerciseNoteFor(exerciseNotes, noteKey);
    const draft = exerciseNoteDrafts[noteKey] ?? saved;
    if (draft !== saved && !window.confirm("Descartar o texto ainda não salvo?")) return;
    setEditingExerciseNotes(current => current.filter(key => key !== noteKey));
    setExerciseNoteDrafts(current => { const next = { ...current }; delete next[noteKey]; return next; });
  }

  function persistExerciseNote(noteKey: string) {
    setExerciseNotes(current => saveExerciseNote(current, noteKey, exerciseNoteDrafts[noteKey] || ""));
    setEditingExerciseNotes(current => current.filter(key => key !== noteKey));
    setExerciseNoteDrafts(current => { const next = { ...current }; delete next[noteKey]; return next; });
  }

  function deleteExerciseNote(noteKey: string) {
    if (!window.confirm("Apagar esta observação?")) return;
    setExerciseNotes(current => saveExerciseNote(current, noteKey, ""));
    setEditingExerciseNotes(current => current.filter(key => key !== noteKey));
    setExerciseNoteDrafts(current => { const next = { ...current }; delete next[noteKey]; return next; });
  }

  function verifyExerciseMasterPin() {
    if (!exerciseEdit) return;
    if (!isProfilePinValid(exerciseMasterPin, guildMasterProfile.pin)) {
      setExerciseMasterPinError(true);
      setExerciseMasterPin("");
      return;
    }
    setExerciseMasterPinError(false);
    setExerciseMasterPin("");
    setExerciseMasterAuthorized(true);
    setExerciseEdit({ ...exerciseEdit, step: "selection" });
  }

  function updateExerciseEditName(value: string) {
    if (!exerciseEdit) return;
    const exact = adminExercises.find(item => normalizeExerciseSearch(item.name) === normalizeExerciseSearch(value));
    setExerciseEdit({
      ...exerciseEdit,
      draft: {
        ...exerciseEdit.draft,
        ...(exact ? prescriptionFieldsFromCatalog(exact, exerciseEdit.draft) : { name: value, catalogExerciseId: undefined }),
      },
    });
  }

  function selectExerciseReplacement(item: AdminExercise) {
    if (!exerciseEdit) return;
    setExerciseEdit({
      ...exerciseEdit,
      draft: {
        ...exerciseEdit.draft,
        ...prescriptionFieldsFromCatalog(item, exerciseEdit.draft),
      },
    });
  }

  function confirmExerciseReplacement() {
    if (!exerciseEdit || !exerciseMasterAuthorized) return;
    const replacementName = exerciseEdit.draft.name.trim();
    const normalizedDraft = normalizeStructuredPrescription(exerciseEdit.draft) as WorkoutExercise;
    const repetitions = formatExercisePrescription(normalizedDraft);
    if (!replacementName || !validateExercisePrescription(normalizedDraft).valid || normalizeExerciseSearch(replacementName) === normalizeExerciseSearch(exerciseEdit.original.name)) return;
    const change = createPrescriptionSubstitution({
      id: createId("exercise-change"),
      workoutId: exerciseEdit.workoutId,
      blockId: exerciseEdit.blockId,
      exerciseId: exerciseEdit.original.id,
      previousName: exerciseEdit.original.name,
      replacementName,
      replacementCatalogExerciseId: normalizedDraft.catalogExerciseId,
      repetitions,
      laterality: exerciseLaterality(normalizedDraft),
      prescriptionMode: prescriptionMode(normalizedDraft),
      prescriptionUnit: prescriptionUnit(normalizedDraft),
      exactValue: normalizedDraft.exactValue,
      rangeMin: normalizedDraft.rangeMin,
      rangeMax: normalizedDraft.rangeMax,
      changedAt: new Date().toISOString(),
    }, studentPrescriptionSignature) as ExerciseSubstitution;
    const next = {
      ...exerciseSubstitutions,
      [student.name]: [...(exerciseSubstitutions[student.name] || []), change],
    };
    setExerciseSubstitutions(next);
    window.localStorage.setItem("rpg-terra-exercise-substitutions", JSON.stringify(next));
    setDoneBlocks(current => current.filter(blockId => blockId !== exerciseEdit.blockId));
    setExerciseEdit(null);
    setExerciseMasterAuthorized(false);
  }

  function prescribeCycles(event: React.FormEvent) {
    event.preventDefault();
    const target = prescriptionStudents.find(item => item.name === cyclePrescription.student);
    if (!target || !canAccessPractitioner(currentRole, expectedAdministrativeId, target.id, teachers)) {
      setPrescriptionNotice("Acesso negado: este praticante não está vinculado ao seu perfil.");
      return;
    }
    const confirmation = buildPrescriptionConfirmation({ studentName: cyclePrescription.student, totalCycles: cyclePrescription.totalCycles, workoutIds: cyclePrescription.workoutIds, workoutLibrary }) as typeof pendingPrescriptionConfirmation;
    if (!confirmation) return;
    setPrescriptionNotice("");
    setPrescriptionConfirmationError("");
    prescriptionConfirmationLock.current = false;
    setPrescriptionConfirmationBusy(false);
    setPendingPrescriptionConfirmation(confirmation);
  }

  function closePrescriptionConfirmation() {
    if (prescriptionConfirmationLock.current) return;
    closeDialogAndRestoreFocus(() => setPendingPrescriptionConfirmation(null), prescriptionSubmitRef.current);
  }

  function confirmCyclePrescription() {
    const confirmation = pendingPrescriptionConfirmation;
    if (!confirmation || prescriptionConfirmationLock.current) return;
    if (!prescriptionStudents.some(item => item.name === confirmation.studentName && canAccessPractitioner(currentRole, expectedAdministrativeId, item.id, teachers))) {
      setPrescriptionConfirmationError("A responsabilidade por este praticante mudou. Revise o vínculo antes de prescrever.");
      return;
    }
    prescriptionConfirmationLock.current = true;
    setPrescriptionConfirmationBusy(true);
    const previousPlans = window.localStorage.getItem("rpg-terra-cycle-plans");
    const previousSubstitutions = window.localStorage.getItem("rpg-terra-exercise-substitutions");
    const totalCycles = confirmation.totalCycles;
    const workoutIds = [...confirmation.workoutIds];
    const updatedAt = new Date().toISOString();
    const next = { ...cyclePlans, [confirmation.studentName]: {
      totalCycles,
      workoutIds,
      workoutSnapshots: snapshotPrescriptionWorkouts(confirmation.workouts, workoutIds) as Record<string, WorkoutTemplate>,
      completed: [],
      assignedAt: localIsoDate(),
      updatedAt,
    } };
    const nextSubstitutions = { ...exerciseSubstitutions };
    delete nextSubstitutions[confirmation.studentName];
    let completed = false;
    try {
      window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(next));
      window.localStorage.setItem("rpg-terra-exercise-substitutions", JSON.stringify(nextSubstitutions));
      setCyclePlans(next);
      if (exerciseSubstitutions[confirmation.studentName]?.length) setExerciseSubstitutions(nextSubstitutions);
      setDoneBlocks([]);
      setPrescriptionNotice(`${confirmation.studentName} recebeu a sequência ${sequenceLabel(workoutIds.length)} · ${totalCycles * workoutIds.length} sessões enviadas para a ficha.`);
      notifyTrainingSync({ type: "prescription", student: confirmation.studentName, sentAt: Date.now() });
      completed = true;
      delete prescriptionDrafts.current[confirmation.studentName];
      delete prescriptionBaselines.current[confirmation.studentName];
      prescriptionEditedStudents.current.delete(confirmation.studentName);
      setPendingPrescriptionConfirmation(null);
    } catch {
      if (previousPlans === null) window.localStorage.removeItem("rpg-terra-cycle-plans");
      else window.localStorage.setItem("rpg-terra-cycle-plans", previousPlans);
      if (previousSubstitutions === null) window.localStorage.removeItem("rpg-terra-exercise-substitutions");
      else window.localStorage.setItem("rpg-terra-exercise-substitutions", previousSubstitutions);
      setPrescriptionConfirmationError("Não foi possível concluir a prescrição. Nenhuma confirmação foi concluída; tente novamente.");
    } finally {
      if (!completed) prescriptionConfirmationLock.current = false;
      setPrescriptionConfirmationBusy(false);
    }
  }

  function markPrescriptionEdited() {
    const name = cyclePrescription.student;
    if (!prescriptionStudents.some(item => item.name === name)) return;
    if (!prescriptionBaselines.current[name]) {
      const base = prescriptionBase(name);
      prescriptionBaselines.current[name] = { ...base, workoutIds: [...base.workoutIds] };
    }
    prescriptionEditedStudents.current.add(name);
  }

  function selectPrescriptionStudent(name: string) {
    if (!prescriptionStudents.some(item => item.name === name)) {
      setPrescriptionNotice("");
      setCyclePrescription({ student: "", totalCycles: 6, workoutIds: [] });
      return;
    }
    if (cyclePrescription.student && prescriptionStudents.some(item => item.name === cyclePrescription.student) && prescriptionEditedStudents.current.has(cyclePrescription.student)) {
      if (prescriptionDirty(cyclePrescription)) prescriptionDrafts.current[cyclePrescription.student] = { ...cyclePrescription, workoutIds: [...cyclePrescription.workoutIds] };
      else {
        delete prescriptionDrafts.current[cyclePrescription.student];
        delete prescriptionBaselines.current[cyclePrescription.student];
        prescriptionEditedStudents.current.delete(cyclePrescription.student);
      }
    }
    setPrescriptionNotice("");
    if (prescriptionDrafts.current[name]) {
      setCyclePrescription(prescriptionDrafts.current[name]);
    } else {
      const base = prescriptionBase(name);
      prescriptionBaselines.current[name] = { ...base, workoutIds: [...base.workoutIds] };
      setCyclePrescription(base);
    }
  }
  function focusPrescriptionStudent(name: string) {
    if (!prescriptionStudents.some(item => item.name === name)) return;
    selectPrescriptionStudent(name);
    requestAnimationFrame(() => {
      prescriptionSearchRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      prescriptionSearchRef.current?.focus({ preventScroll: true });
    });
  }
  function clearPrescriptionSequence() {
    if (cyclePrescription.workoutIds.length && prescriptionDirty(cyclePrescription) && !window.confirm("Limpar a sequência em montagem? A prescrição salva continuará intacta.")) return;
    markPrescriptionEdited();
    setCyclePrescription(current => ({ ...current, workoutIds: [] }));
  }

  function togglePrescriptionWorkout(id: string) {
    const selected = cyclePrescription.workoutIds.includes(id);
    if (!selected && cyclePrescription.workoutIds.length >= 4) return;
    setPrescriptionNotice("");
    markPrescriptionEdited();
    setCyclePrescription({
      ...cyclePrescription,
      workoutIds: selected ? cyclePrescription.workoutIds.filter(workoutId => workoutId !== id) : [...cyclePrescription.workoutIds, id],
    });
  }

  function movePrescriptionWorkout(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= cyclePrescription.workoutIds.length) return;
    const workoutIds = [...cyclePrescription.workoutIds];
    [workoutIds[index], workoutIds[target]] = [workoutIds[target], workoutIds[index]];
    markPrescriptionEdited();
    setCyclePrescription({ ...cyclePrescription, workoutIds });
  }

  function togglePractitioner(index: number) {
    setAdminStudents(adminStudents.map((item, itemIndex) => itemIndex === index ? { ...item, active: !item.active } : item));
  }

  function requestPractitionerRemoval(index: number, action: PractitionerRemovalState["action"]) {
    setRemovingPractitioner(false);
    setPractitionerDeleteConfirmation("");
    setPractitionerRemovalError("");
    setPendingPractitionerRemoval({ index, step: "initial", action });
  }

  function reviewPractitionerRemoval() {
    if (!pendingPractitionerRemoval) return;
    setPendingPractitionerRemoval({ ...pendingPractitionerRemoval, step: "trajectory" });
  }

  async function confirmPractitionerRemoval() {
    if (!pendingPractitionerRemoval || removingPractitioner) return;
    const removedStudent = adminStudents[pendingPractitionerRemoval.index];
    if (!removedStudent) {
      setPendingPractitionerRemoval(null);
      return;
    }

    setRemovingPractitioner(true);
    const name = removedStudent.name;
    if (pendingPractitionerRemoval.action === "quarantine") {
      const quarantinedStudents = adminStudents.map((item, itemIndex) => itemIndex === pendingPractitionerRemoval.index ? { ...item, active: false, quarantined: true } : item);
      const nextActiveStudent = quarantinedStudents.find(item => item.active && !item.quarantined);
      setAdminStudents(quarantinedStudents);
      window.localStorage.setItem("rpg-terra-practitioners", JSON.stringify(quarantinedStudents));
      if (cyclePrescription.student === name) setCyclePrescription({ ...cyclePrescription, student: nextActiveStudent?.name || "" });
      setPendingPractitionerRemoval(null);
      setRemovingPractitioner(false);
      return;
    }

    if (!removedStudent.quarantined) {
      setPendingPractitionerRemoval(null);
      setRemovingPractitioner(false);
      return;
    }

    if (!matchesPermanentDeleteConfirmation(practitionerDeleteConfirmation)) return;
    const historyEntries = workoutHistory[name] || [];
    const remoteDeletes = await Promise.allSettled(historyEntries.map(async entry => {
      const response = await fetch(`/api/workout-history?id=${encodeURIComponent(entry.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`history-delete-${response.status}`);
    }));
    if (remoteDeletes.some(result => result.status === "rejected")) {
      setPractitionerRemovalError("Não foi possível remover todos os registros relacionados. Nenhum dado local foi alterado; tente novamente.");
      setRemovingPractitioner(false);
      return;
    }

    const remainingStudents = adminStudents.filter((_, itemIndex) => itemIndex !== pendingPractitionerRemoval.index);
    const removeStudentKey = <T,>(record: Record<string, T>) => {
      const next = { ...record };
      delete next[name];
      return next;
    };
    const nextTrainingLog = removeStudentKey(trainingLog);
    const nextWorkoutHistory = removeStudentKey(workoutHistory);
    const nextCyclePlans = removeStudentKey(cyclePlans);
    const nextLoadHistory = removeStudentKey(exerciseLoadHistory);
    delete nextLoadHistory[practitionerMemoryId(removedStudent)];
    const nextSubstitutions = removeStudentKey(exerciseSubstitutions);
    setAdminStudents(remainingStudents);
    setTrainingLog(nextTrainingLog);
    setWorkoutHistory(nextWorkoutHistory);
    setCyclePlans(nextCyclePlans);
    setExerciseLoadHistory(nextLoadHistory);
    setExerciseSubstitutions(nextSubstitutions);
    window.localStorage.setItem("rpg-terra-practitioners", JSON.stringify(remainingStudents));
    window.localStorage.setItem("rpg-terra-training-log", JSON.stringify(nextTrainingLog));
    window.localStorage.setItem("rpg-terra-workout-history", JSON.stringify(nextWorkoutHistory));
    window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(nextCyclePlans));
    window.localStorage.setItem("rpg-terra-exercise-loads", JSON.stringify(nextLoadHistory));
    window.localStorage.setItem("rpg-terra-exercise-substitutions", JSON.stringify(nextSubstitutions));

    const nextActiveStudent = remainingStudents.find(item => item.active) || remainingStudents[0];
    if (cyclePrescription.student === name) setCyclePrescription({ ...cyclePrescription, student: nextActiveStudent?.name || "" });
    setPendingPractitionerRemoval(null);
    setPractitionerDeleteConfirmation("");
    setPractitionerRemovalError("");
    setRemovingPractitioner(false);
  }

  function restorePractitioner(index: number) {
    setAdminStudents(adminStudents.map((item, itemIndex) => itemIndex === index ? { ...item, active: true, quarantined: false } : item));
  }

  function openWorkoutBuilder(workout?: WorkoutTemplate) {
    if (workout && workoutQuarantine.some(item => item.workout.id === workout.id)) {
      setWorkoutLibraryNotice("Restaure o treino antes de editá-lo.");
      return;
    }
    setWorkoutSaveAttempted(false);
    const navigation = {
      role: currentRole,
      profileId: currentRole === "counselor" ? route.accessProfileId : null,
      workoutId: workout?.id || null,
      returnTier: workoutTierFilter,
    };
    if (workout) editWorkoutInCurrentTab(window, navigation);
    else openWorkoutCreator(window, navigation);
  }

  function duplicateWorkout(workout: WorkoutTemplate) {
    setWorkoutLibraryNotice("");
    const result = duplicateWorkoutTemplate(workoutLibrary, workout.id, createId);
    if (!result) {
      setWorkoutLibraryNotice("O treino original não foi encontrado. A Biblioteca não foi alterada.");
      return;
    }
    try {
      persistWorkoutLibrary(window.localStorage, result.library);
      setWorkoutLibrary(result.library as WorkoutTemplate[]);
      setWorkoutLibraryNotice(`${result.copy.name} foi adicionada à Biblioteca.`);
      notifyTrainingSync({ type: "library", sentAt: Date.now() });
    } catch {
      setWorkoutLibraryNotice("Não foi possível salvar a cópia. O treino original permanece intacto.");
    }
  }

  function closeWorkoutBuilder() {
    if (workoutDraftDirty) {
      setWorkoutCreatorExitConfirmation(true);
      return;
    }
    finishClosingWorkoutBuilder();
  }

  function finishClosingWorkoutBuilder() {
    setDuplicatingWorkoutName(null);
    setShowGrimoire(false);
    setWorkoutCreatorExitConfirmation(false);
    if (workoutCreatorStandalone) {
      if (route.workoutEditId) {
        window.location.assign(trainerReturnRoute({ role: currentRole, profileId: currentRole === "counselor" ? route.accessProfileId : null, returnTier: route.workoutReturnTier }, window.location.pathname));
        return;
      }
      window.close();
      window.location.assign(`${window.location.pathname}?area=treinador`);
      return;
    }
    if (trainerStandalone) {
      setAdminTab("workouts");
      setShowAdmin(true);
    }
  }

  function updateWorkoutBlock(blockId: string, changes: Partial<WorkoutBlock>) {
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.map(block => block.id === blockId ? { ...block, ...changes } : block) });
  }

  function addWorkoutBlock() {
    setWorkoutDraft({
      ...workoutDraft,
      blocks: [...workoutDraft.blocks, { id: createId("block"), name: `Bloco ${workoutDraft.blocks.length + 1}`, rounds: 3, exercises: [] }],
    });
  }

  function removeWorkoutBlock(blockId: string) {
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.filter(block => block.id !== blockId) });
  }

  function addExerciseToBlock(blockId: string) {
    const exercise: WorkoutExercise = { id: createId("exercise"), name: "", repetitions: "", laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "rep" };
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.map(block => block.id === blockId ? { ...block, exercises: [...block.exercises, exercise] } : block) });
  }

  function updateBlockExercise(blockId: string, exerciseId: string, changes: Partial<WorkoutExercise>) {
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.map(block => block.id === blockId ? { ...block, exercises: block.exercises.map(exercise => exercise.id === exerciseId ? { ...exercise, ...changes } : exercise) } : block) });
  }

  function removeBlockExercise(blockId: string, exerciseId: string) {
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.map(block => block.id === blockId ? { ...block, exercises: block.exercises.filter(exercise => exercise.id !== exerciseId) } : block) });
  }

  function saveGrimoireWorkout(event: React.FormEvent) {
    event.preventDefault();
    if (savingWorkout) return;
    setWorkoutSaveAttempted(true);
    setWorkoutSaveNotice("");
    const validBlocks = workoutDraft.blocks.filter(block => block.name.trim() && block.exercises.length > 0 && block.exercises.every(exercise => exercise.name.trim() && (exercise.exactValue != null || exercise.rangeMin != null || exercise.rangeMax != null ? validateExercisePrescription(exercise).valid : exercise.repetitions.trim())));
    if (!workoutDraft.name.trim() || validBlocks.length !== workoutDraft.blocks.length || validBlocks.length === 0) {
      setWorkoutSaveNotice("Preencha o nome e mantenha ao menos um bloco completo com exercícios.");
      return;
    }
    setSavingWorkout(true);
    try {
      const editingExistingWorkout = Boolean(workoutDraft.id);
      const result = saveWorkoutToStorage(window.localStorage, workoutDraft, createId, workoutLibrary);
      setWorkoutLibrary(result.library as WorkoutTemplate[]);
      setWorkoutDraft(result.workout as WorkoutTemplate);
      setWorkoutDraftInitial(JSON.stringify(result.workout));
      setWorkoutSaveNotice(editingExistingWorkout
        ? `${result.workout.name} foi atualizado. Prescrições existentes mantêm o snapshot anterior.`
        : `${result.workout.name} foi adicionado à Biblioteca e está disponível para prescrição.`);
      notifyTrainingSync({ type: "library", sentAt: Date.now() });
      if (workoutCreatorStandalone) {
        window.location.assign(trainerReturnRoute({ role: currentRole, profileId: currentRole === "counselor" ? route.accessProfileId : null, returnTier: route.workoutReturnTier }, window.location.pathname));
        return;
      }
      if (!workoutCreatorStandalone) {
        setDuplicatingWorkoutName(null);
        setShowGrimoire(false);
        if (trainerStandalone) {
          setAdminTab("workouts");
          setShowAdmin(true);
        }
      }
    } catch {
      setWorkoutSaveNotice("Não foi possível salvar. O formulário foi preservado para uma nova tentativa.");
    } finally {
      setSavingWorkout(false);
    }
  }

  function workoutInUse(id: string) {
    return workoutIsPrescribedForPractitioners(id, cyclePlans, accessibleAdminStudents, normalizeCyclePlan);
  }

  function removeWorkout(id: string) {
    if (currentRole !== "guild-master") return;
    setPendingWorkoutRemoval({ workoutId: id, step: "initial" });
    setWorkoutLibraryNotice("");
  }

  function confirmWorkoutArchive() {
    if (currentRole !== "guild-master") return;
    if (!pendingWorkoutRemoval) return;
    try {
      const result = archiveWorkout(
        window.localStorage,
        workoutLibrary,
        workoutQuarantine,
        pendingWorkoutRemoval.workoutId,
        defaultWorkoutLibrary.map(workout => workout.id),
        new Date().toISOString(),
      );
      if (!result.applied) throw new Error("reason" in result ? result.reason : "archive failed");
      setWorkoutLibrary(result.library as WorkoutTemplate[]);
      setWorkoutQuarantine(result.quarantine as QuarantinedWorkout[]);
      if ("snapshots" in result) setWorkoutArchiveSnapshots(result.snapshots as Record<string, WorkoutTemplate>);
      setCyclePrescription({ ...cyclePrescription, workoutIds: cyclePrescription.workoutIds.filter(id => id !== pendingWorkoutRemoval.workoutId) });
      setWorkoutLibraryNotice("Treino enviado para a quarentena. Prescrições existentes foram preservadas.");
      setPendingWorkoutRemoval(null);
      notifyTrainingSync({ type: "library", sentAt: Date.now() });
    } catch {
      setWorkoutLibraryNotice("Não foi possível enviar o treino para a quarentena. A Biblioteca foi preservada.");
    }
  }

  function restoreQuarantinedWorkout(id: string) {
    if (currentRole !== "guild-master") return;
    try {
      const result = restoreWorkout(window.localStorage, workoutLibrary, workoutQuarantine, id);
      if (!result.applied) {
        setWorkoutLibraryNotice("reason" in result && result.reason === "id-conflict" ? "Já existe um treino ativo com este ID. O item continua na quarentena." : "O treino arquivado não foi encontrado.");
        return;
      }
      setWorkoutLibrary(result.library as WorkoutTemplate[]);
      setWorkoutQuarantine(result.quarantine as QuarantinedWorkout[]);
      if ("snapshots" in result) setWorkoutArchiveSnapshots(result.snapshots as Record<string, WorkoutTemplate>);
      setWorkoutLibraryNotice("Treino restaurado com o mesmo ID e novamente disponível para prescrição.");
      notifyTrainingSync({ type: "library", sentAt: Date.now() });
    } catch {
      setWorkoutLibraryNotice("Não foi possível restaurar. O item permanece na quarentena.");
    }
  }

  function confirmPermanentWorkoutDelete() {
    if (currentRole !== "guild-master") return;
    if (!pendingWorkoutPermanentDelete) return;
    try {
      const result = permanentlyDeleteWorkout(window.localStorage, workoutLibrary, workoutQuarantine, pendingWorkoutPermanentDelete, workoutDeleteConfirmation);
      if (!result.applied) {
        setWorkoutLibraryNotice("reason" in result && result.reason === "essential" ? "Treinos essenciais de demonstração não podem ser excluídos permanentemente." : "Digite exatamente excluir para confirmar.");
        return;
      }
      setWorkoutQuarantine(result.quarantine as QuarantinedWorkout[]);
      if ("snapshots" in result) setWorkoutArchiveSnapshots(result.snapshots as Record<string, WorkoutTemplate>);
      setPendingWorkoutPermanentDelete(null);
      setWorkoutDeleteConfirmation("");
      setWorkoutLibraryNotice("Treino excluído permanentemente. Prescrições e históricos permaneceram intactos.");
      notifyTrainingSync({ type: "library", sentAt: Date.now() });
    } catch {
      setWorkoutLibraryNotice("Não foi possível excluir. O treino continua na quarentena.");
    }
  }

  return (
    <main className={`app-shell ${screen === "workout" && profileTab !== "training" ? "practitioner-neutral-shell" : ""}`}>
      <header className="topbar">
        <button className="brand" onClick={workoutCreatorStandalone ? closeWorkoutBuilder : exitSession} aria-label={workoutCreatorStandalone ? "Fechar criador de treino" : trainerStandalone ? "Fechar área do treinador" : "Voltar ao início"}>
          <img className="brand-logo" src="/terra-logo.png" alt="TERRA" />
        </button>
        {workoutCreatorStandalone ? (
          <button className="admin-link trainer-close-tab" onClick={closeWorkoutBuilder}>Fechar criador</button>
        ) : trainerStandalone ? (
          <button className="admin-link trainer-close-tab" onClick={closeTrainerArea}>Fechar aba</button>
        ) : screen !== "select" && (!route.accessRole || administrativeAuthPhase === "authenticated") ? (
          <button className="admin-link" onClick={exitSession}>Encerrar sessão</button>
        ) : null}
      </header>

      {assistedAccessActive&&screen!=="pin"&&<aside className="assisted-master-banner" role="status"><strong>Modo Mestre no perfil de {student.name}</strong><span>As ações seguem as mesmas permissões do perfil acessado.</span><button type="button" onClick={exitSession}>Sair do modo Mestre</button></aside>}

      {screen === "select" && !trainerStandalone && !workoutCreatorStandalone && (
        <section className="select-screen page-enter">
          <div className="eyebrow">RPG TERRA · ESTAÇÃO DE TREINO</div>
          <h1>Quem está cruzando os Portões da Força?</h1>
          <p className="lead">Escolha um perfil para entrar no RPG TERRA.</p>
          <label className="hall-search"><span>LOCALIZAR PERFIL</span><input type="search" value={hallSearch} onChange={event => setHallSearch(event.target.value)} placeholder="Digite um nome" /></label>
          <div className="student-grid">
            {sortedActiveStudents.map((item, index) => { const plan=normalizeCyclePlan(cyclePlans[item.name]); const sequence=sequenceLabel(plan.workoutIds.length); return (
              <button className={`student-card ${profileRole(item) !== "practitioner" ? "administrative-profile" : ""} ${"isTestData" in item && item.isTestData ? "test-profile" : ""}`} key={`${item.name}-${index}`} onClick={() => chooseStudent(item)}>
                {"isTestData" in item && item.isTestData && <span className="test-profile-badge">PERFIL DE TESTE</span>}
                {"avatarSrc" in item ? <span className="game-avatar card role-avatar"><img src={profileRole(item)==="counselor"?counselorAvatarPath(item.avatarSrc):item.avatarSrc} alt={`Avatar de ${item.roleLabel}`} onError={event=>{const fallback=profileRole(item)==="counselor"?"/avatars/counselor.png":"/avatars/guild-master.png";if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}} /></span> : <GameAvatar classId={item.classId} className={item.className} gender={item.avatarGender} level={item.level} context="hall" />}
                <span className={`student-footer ${profileRole(item) !== "practitioner" ? "administrative-footer" : ""}`}><span className="student-copy"><strong>{profileRole(item) === "guild-master" ? "RR" : profileRole(item) === "practitioner" ? practitionerFirstName(item.name) : item.name}</strong><small>{"roleLabel" in item ? item.roleLabel : item.className}</small></span>{profileRole(item) === "practitioner" && <span className="student-stats"><span className="card-sequence">TREINO {sequence}</span><span className="level">NÍVEL <b>{item.level}</b></span></span>}</span>
              </button>
            )})}
            {!sortedActiveStudents.length && <p className="hall-empty">Nenhum perfil encontrado.</p>}
          </div>
          <div className="station-note"><span>●</span> Estação disponível</div>
          {profileCompletedCyclePlans.length > 0 && <section className="completion-notices" aria-label="Notificações de tarefas concluídas"><div className="completion-heading"><p className="eyebrow">FEITOS RECENTES</p><h2>Tarefas concluídas</h2></div><div className="completion-balloon-list">{profileCompletedCyclePlans.map(([name,rawPlan]) => { const practitioner=adminStudents.find(item=>item.name===name); const plan=normalizeCyclePlan(rawPlan); return <article className="completion-balloon" key={name}>{practitioner && <GameAvatar className={practitioner.className} gender={practitioner.avatarGender} level={practitioner.level} size="tiny" />}<span className="completion-mark">✓</span><div><small>TAREFA CONCLUÍDA</small><strong>{name}</strong><p>{plan.totalCycles} ciclos {sequenceLabel(plan.workoutIds.length)} finalizados</p></div></article> })}</div></section>}
          <div className="home-summaries">
            <section className="loot-ranking"><div className="ranking-title"><div><p className="eyebrow">FREQUÊNCIA DO MÊS</p><h2>Dias treinados</h2></div><p>Zera no primeiro dia de cada mês.</p></div><div className="ranking-list">{ranking.map((item,index) => <div className={`ranking-row place-${index+1}`} key={item.name}><span className="rank-position">{index+1}</span><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="rank-name"><strong>{item.name}</strong><small>{item.className}</small></div><div className="loot-gems"><span>{Array.from({length:Math.min(item.points,8)}).map((_,pointIndex) => <i key={pointIndex}>◆</i>)}</span><b>{item.points}</b><small>dias</small></div></div>)}</div></section>
          </div>
        </section>
      )}

      {route.accessRole && administrativeAuthPhase === "loading" && <section className="access-loading page-enter" aria-live="polite"><p className="eyebrow">VERIFICANDO ACESSO</p><h1>Validando sessão…</h1></section>}

      {route.accessRole && administrativeAuthPhase === "denied" && <section className="access-denied page-enter" role="alert"><p className="eyebrow">ACESSO INVÁLIDO</p><h1>Perfil administrativo não encontrado</h1><p>O papel e o identificador do professor precisam corresponder a um perfil ativo.</p><button className="primary" onClick={() => window.location.assign(window.location.pathname)}>Voltar ao Hall</button></section>}

      {route.masterConsultation && administrativeAuthPhase === "authenticated" && masterConsultation.authorized && <MasterReadOnlyConsultation consultation={masterConsultation} records={allWorkoutHistory.filter(entry=>entry.studentId===masterConsultation.profile.id)} onReturn={()=>{if(window.opener)window.close();else window.location.assign(`${window.location.pathname}?papel=guild-master`);}} />}
      {route.masterConsultation && administrativeAuthPhase === "authenticated" && !masterConsultation.authorized && <section className="access-denied page-enter" role="alert"><p className="eyebrow">CONSULTA NÃO AUTORIZADA</p><h1>Abra novamente pelo Calendário do Mestre</h1><p>O vínculo temporário desta consulta expirou ou o destino não está mais disponível.</p><button className="primary" onClick={()=>window.location.assign(`${window.location.pathname}?papel=guild-master`)}>Voltar ao Acompanhamento</button></section>}

      {(screen === "pin"||assistedAccessInvalid) && ((!route.accessRole && route.practitioner) || (route.accessRole && administrativeAuthPhase === "pin")) && (
        <section className="pin-screen page-enter">
          <button className="back" onClick={leavePinScreen}>← Voltar</button>
          {"avatarSrc" in student && student.avatarSrc ? <span className="game-avatar small pin-role-avatar"><img src={student.role==="counselor"?counselorAvatarPath(student.avatarSrc):student.avatarSrc} alt={`Avatar de ${student.name}`} onError={event=>{const fallback=student.role==="counselor"?"/avatars/counselor.png":"/avatars/guild-master.png";if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}} /></span> : <GameAvatar className={student.className} gender={student.avatarGender} level={student.level} size="small" />}
          <p className="eyebrow">OLÁ, {student.name.toUpperCase()}</p>
          <h1>Digite seu PIN</h1>
          <PinFields value={pin} onChange={value=>{setPinError(false);setPin(numericPin(value));}} onSubmit={submitProfilePin} error={pinError} disabled={pinSubmitting} label="PIN do perfil" errorId="profile-pin-error" autoFocus />
          {pinError && <p className="pin-error" id="profile-pin-error">PIN incorreto. Tente novamente.</p>}
          <div className="keypad">
            {["1","2","3","4","5","6","7","8","9","", "0", "⌫"].map((key, i) =>
              key ? <button key={i} disabled={pinSubmitting} onClick={() => {if(key === "⌫"){setPinError(false);setPin(current => current.slice(0,-1));}else enterDigit(key);}}>{key}</button> : <span key={i} />
            )}
          </div>
          <small className="prototype-hint">Digite o PIN definido pelo treinador.</small>
          {assistedTargetProfile&&currentRole!=="guild-master"&&<section className="assisted-master-entry" aria-labelledby="assisted-master-title"><p id="assisted-master-title">Acesso do Mestre</p><PinFields value={masterPin} onChange={changeMasterPin} onSubmit={enterAssistedMode} error={masterPinMessage} disabled={masterPinSubmitting} variant="compact" label="PIN do Mestre" errorId="assisted-master-message"/><small id="assisted-master-help">Entrada reservada ao Mestre da Guilda.</small>{masterPinMessage&&<em id="assisted-master-message" role="alert">{masterPinMessage}</em>}</section>}
        </section>
      )}

      {screen === "workout" && !assistedAccessInvalid && (
        <section className="workout-screen page-enter">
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

          <div className={`quest-panel ${profileTab === "training" ? `workout-tier-view ${currentWorkoutTier}` : ""}`}>
            <nav className="profile-tabs" aria-label="Perfil do praticante">
              <button className={profileTab === "profile" ? "active" : ""} onClick={() => { setProfileTab("profile"); setHighlightedHistoryId(null); }}>Perfil</button>
              <button className={profileTab === "training" ? "active" : ""} onClick={() => setProfileTab("training")}>Treino de hoje</button>
              <button className={profileTab === "history" ? "active" : ""} onClick={() => { setProfileTab("history"); setHighlightedHistoryId(null); setHistoryNotice(""); }}>Registro de treinos</button>
              {achievementGalleryVisible && <button className={profileTab === "achievements" ? "active" : ""} onClick={() => { setProfileTab("achievements"); setHighlightedHistoryId(null); }}>Galeria de Conquistas</button>}
            </nav>
            {profileTab === "profile" ? (
              <div className="profile-home">
                <section className="cycle-progress">
                  <div className="next-workout-card"><div><p className="eyebrow">PRÓXIMO TREINO</p>{cycleProjection.nextWorkoutId?<><h2>{nextWorkoutLetter} — {currentWorkout.name}</h2><p>Posição {Math.min(studentCycle.completed.length+1,totalCycleWorkouts)} de {totalCycleWorkouts} na prescrição</p></>:<><h2>Prescrição concluída</h2><p>Não há outro treino disponível neste ciclo.</p></>}</div>{cycleProjection.nextWorkoutId&&<button type="button" className="primary" onClick={()=>setProfileTab("training")}>Iniciar próximo treino</button>}</div>
                  <div className="cycle-title"><div><p className="eyebrow">CICLO DE TREINO</p><h2>Sequência {studentSequence}</h2></div><strong>{prescriptionProgressLabel(studentCycle.completed.length,totalCycleWorkouts)}</strong></div>
                  <div className="cycle-grid" style={{"--cycle-count":studentWorkoutCount} as React.CSSProperties}>
                    <div className="cycle-grid-head"><span>Ordem</span>{workoutLetters.slice(0,studentWorkoutCount).map((_,index) => <b key={index}>{index+1}</b>)}</div>
                    {Array.from({length:studentCycle.totalCycles},(_,cycleIndex) => <div className="cycle-row" key={cycleIndex}><span>{cycleIndex+1}</span>{cycleProjection.items.slice(cycleIndex*studentWorkoutCount,(cycleIndex+1)*studentWorkoutCount).map((item:any,itemIndex:number) => {
                      const projectionIndex=cycleIndex*studentWorkoutCount+itemIndex;
                      if(item.kind==="completed")return <button type="button" className="complete" key={item.sessionId} onClick={() => openCompletedWorkoutRecord(item.completion, item.originalIndex)} aria-label={`Abrir registro do treino ${item.letter} concluído em ${new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR")}`}><b>{item.letter}</b><small>{new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}</small><em>↗</em></button>;
                      const label=item.selected?`Treino ${item.letter} escolhido como próximo`:`Escolher treino ${item.letter} como próximo`;
                      return canSelectProjectedWorkout?<button type="button" className={`cycle-future ${item.recommended?"next":""} ${item.selected?"selected":""}`} key={`${item.workoutId}-${projectionIndex}`} onClick={()=>chooseProjectedWorkout(item.workoutId)} aria-label={label} aria-current={item.selected?"step":undefined}><b>{item.letter}</b><small>{item.selected?"escolhido":"disponível"}</small></button>:<i className={`cycle-future ${item.recommended?"next":""} ${item.selected?"selected":""}`} key={`${item.workoutId}-${projectionIndex}`}><b>{item.letter}</b><small>{item.selected?"escolhido":"disponível"}</small></i>;
                    })}</div>)}
                  </div>
                  <p className="cycle-history-hint">Treinos futuros podem ser escolhidos livremente. Concluídos abrem o registro original da sessão.</p>
                </section>
                <PractitionerAnnualFrequency records={studentWorkoutHistory} practitionerName={student.name} showCalendar={false} />
                {currentRole!=="counselor"&&<LoadHistory key={studentMemoryId} records={studentWorkoutHistory} exerciseCatalog={adminExercises} scopeKey={studentMemoryId} onOpenRecord={recordId=>{setProfileTab("history");setHighlightedHistoryId(recordId);setHistoryNotice("Registro congelado aberto a partir do histórico de cargas.");}} />}
                <div className="profile-columns">
                  <TrainingCalendar entries={studentWorkoutHistory} />
                  <section className="recent-workouts"><div className="calendar-heading"><strong>Últimos treinos</strong><small>atividades recentes</small></div>{recentWorkouts.length ? recentWorkouts.map((entry,index) => {const completion=workoutHistoryCompletion(entry);return <button type="button" className="recent-workout-entry" key={`${entry.date}-${entry.workoutId}-${index}`} onClick={()=>{setPendingHistoryDelete(null);setProfileTab("history");setHighlightedHistoryId(entry.id);setHistoryNotice("Registro congelado aberto a partir dos últimos treinos.");}}><span>{new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}</span><div><strong>{entry.letter} · {entry.workoutName}</strong><small>{recentWorkoutStatus(entry,completion)} · +{XP_REWARDS.workout.toLocaleString("pt-BR")} XP</small></div><em aria-hidden="true">↗</em></button>}) : <p className="empty-message">Nenhum treino registrado.</p>}</section>
                </div>
              </div>
            ) : profileTab === "achievements" ? (
              <PractitionerAchievementGallery model={achievementGalleryModel} />
            ) : profileTab === "history" ? (
              <section className="workout-history-view">
                <header className="workout-history-heading">
                  <div><p className="eyebrow">MEMÓRIA DE TREINAMENTO</p><h1>Registro de treinos</h1><p>Cada sessão concluída fica arquivada com os blocos, repetições e cargas usadas naquele dia, mesmo depois de uma nova prescrição.</p></div>
                  <div className="history-summary"><strong>{studentWorkoutHistory.length}</strong><small>{studentWorkoutHistory.length === 1 ? "sessão salva" : "sessões salvas"}</small><span className={`history-storage ${historyStorage}`}>{historyStorage === "synced" ? "Registro protegido" : historyStorage === "loading" ? "Sincronizando" : "Cópia local ativa"}</span></div>
                </header>
                <div className="history-readonly-note"><span>◇</span><div><strong>Retrato fixo da sessão</strong><small>As cargas arquivadas não podem ser editadas. Excluir um registro não altera o XP nem a prescrição atual.</small></div></div>
                {historyNotice && <p className="history-notice" aria-live="polite">{historyNotice}</p>}
                {studentWorkoutHistory.length ? <div className="workout-history-list">{studentWorkoutHistory.map((entry) => {
                  const exerciseTotal = entry.blocks.reduce((total, block) => total + block.exercises.length, 0);
                  const historyCompletion = workoutHistoryCompletion(entry);
                  const historyTier = normalizeWorkoutTier(entry.workoutTier);
                  return <article id={`history-record-${entry.id}`} className={`history-session-card tier-${historyTier} ${highlightedHistoryId === entry.id ? "history-highlighted" : ""}`} key={entry.id}>
                    <header className="history-session-header">
                      <time dateTime={entry.date}><b>{new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit" })}</b><span>{new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(" de ", " ")}</span></time>
                      <div className="history-session-title"><small>SEQUÊNCIA {entry.sequence} · CICLO {entry.cycleNumber}</small><h2>{entry.letter} · {entry.workoutName}</h2>{historyCompletion.kind === "partial" && <strong className="history-partial-label">Treino parcial · {historyCompletion.completedBlockIds.length} de {historyCompletion.totalBlockCount} blocos concluídos</strong>}<p><em className={`workout-tier-badge ${historyTier}`}>{workoutTierMeta(historyTier).label}</em> · {entry.blocks.length} {entry.blocks.length === 1 ? "bloco" : "blocos"} · {exerciseTotal} {exerciseTotal === 1 ? "exercício" : "exercícios"}</p></div>
                      <div className="history-delete-area"><button type="button" className="history-delete-button" onClick={() => { setPendingHistoryDelete(entry.id); setHistoryDeleteStep("initial"); setHistoryDeleteConfirmation(""); setHistoryNotice(""); }}>Excluir registro</button></div>
                    </header>
                    <div className="history-block-list">{historyCompletion.kind === "partial" && historyCompletion.incompleteBlockIds.length > 0 && <p className="history-partial-note">Blocos não concluídos: {(historyCompletion.incompleteBlocks.length ? historyCompletion.incompleteBlocks.map((block: {name:string}) => block.name) : historyCompletion.incompleteBlockIds).join(", ")}</p>}{entry.blocks.length ? entry.blocks.map((block, blockIndex) => <section className="history-block-card" key={`${entry.id}-${block.id}`}>
                      <header><span>{entry.letter}{blockIndex + 1}</span><div><small>BLOCO {blockIndex + 1}</small><strong>{block.name}</strong></div><b>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</b></header>
                      <div>{block.exercises.map((exercise, exerciseIndex) => <div className="history-exercise-row" key={`${entry.id}-${block.id}-${exercise.id}`}><span>{exerciseIndex + 1}</span><div><strong>{exercise.name}</strong><small>{formatExercisePrescription(exercise)}</small></div><aside><small>CARGA REGISTRADA</small><b>{exercise.load}</b></aside></div>)}</div>
                    </section>) : <p className="history-legacy-note">Este registro antigo não possui detalhes de blocos e cargas.</p>}</div>
                    <footer><span>Prescrição iniciada em {new Date(`${entry.prescriptionAssignedAt}T12:00:00`).toLocaleDateString("pt-BR")}</span><b>Somente leitura</b></footer>
                  </article>;
                })}</div> : <div className="history-empty"><span>◇</span><h2>Nenhuma sessão arquivada</h2><p>Ao finalizar o próximo treino, blocos e cargas aparecerão aqui automaticamente.</p></div>}
              </section>
            ) : (<>
            <div className="quest-heading">
              <div><p className="eyebrow">TREINO DO DIA · SEQUÊNCIA {studentSequence}</p><h1>Treino {nextWorkoutLetter} · {currentWorkout.name}</h1><p>Conclua cada bloco depois de executar todas as voltas.</p>{currentWorkoutArchived && <strong className="archived-model">MODELO ARQUIVADO · prescrição existente preservada</strong>}</div>
              <div className="progress-ring" role="progressbar" aria-label={`${completedBlocks} de ${currentBlocks.length} blocos concluídos`} aria-valuemin={0} aria-valuemax={currentBlocks.length} aria-valuenow={completedBlocks} style={{"--progress": `${progress * 3.6}deg`} as React.CSSProperties}><span>{progress}%</span></div>
            </div>
            {completionNotice && <p className="history-notice" role="alert">{completionNotice}</p>}
            <div className="workout-action-bar" role="region" aria-label="Progresso e finalização do treino"><div><strong>{completedBlocks} de {currentBlocks.length} blocos concluídos</strong><span className="linear-progress" role="progressbar" aria-label="Progresso dos blocos" aria-valuemin={0} aria-valuemax={currentBlocks.length} aria-valuenow={completedBlocks}><i style={{width:`${progress}%`}} /></span></div><button className="primary" disabled={currentBlocks.length === 0} onClick={() => { setHadCoffee(false); setHadTea(false); setShowWorkoutCompletionConfirmation(true); }}>{blockCompletion.kind === "empty" ? "Encerrar ou abandonar" : <>Finalizar treino <b>+{XP_REWARDS.workout.toLocaleString("pt-BR")} XP</b></>}</button></div>
            <div className="workout-block-list">
              {currentBlocks.map((block,blockIndex) => {
                const blockDone=doneBlocks.includes(block.id);
                const blockChanges=currentWorkoutChanges.filter(change => change.blockId === block.id);
                return <section className={`workout-block-card ${blockDone ? "block-done" : ""}`} aria-label={`${block.name}: ${blockDone?"bloco concluído":"bloco pendente"}`} key={block.id}>
                <header className="workout-block-header"><span className="block-code">{nextWorkoutLetter}{blockIndex+1}</span><div><small>BLOCO {blockIndex+1}</small><h3>{block.name}</h3><p>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</p>{blockDone&&<strong className="block-complete-status">Bloco concluído</strong>}</div><button type="button" className="block-complete-button" aria-pressed={blockDone} onClick={() => setDoneBlocks(blockDone ? doneBlocks.filter(id => id !== block.id) : [...new Set([...doneBlocks,block.id])])}>{blockDone ? "✓ Bloco concluído" : "Concluir bloco"}</button></header>
                <div className="block-exercises">{block.exercises.map((exercise,exerciseIndex) => {
                  const history=loadHistoryForExercise(exercise);
                  const loadHistoryStripId=`${block.id}:${exercise.id}`;
                  const current=preferredExerciseLoad(exercise);
                  const loadReference=current;
                  const loadParts=splitExerciseLoad(current || "0 kg");
                  const loadValidation=validateExerciseLoadNumber(loadDraft);
                  const canConfirmLoad=executionLoadSubmissionAllowed(loadDraft,loadValidation);
                  const exerciseNoteKeyValue=noteKeyFor(block.id,exercise.id);
                  const savedExerciseNote=exerciseNoteFor(exerciseNotes,exerciseNoteKeyValue);
                  const editingExerciseNote=editingExerciseNotes.includes(exerciseNoteKeyValue);
                  return <div className="block-exercise-row" key={exercise.id}>
                    <span className="exercise-order">{exerciseIndex+1}</span>
                    <div className="exercise-name"><strong>{exercise.name}</strong><small>{formatExercisePrescription(exercise)}</small><button type="button" className="exercise-edit-button" onClick={() => openExerciseEditor(block.id,exercise)}>Editar exercício</button></div>
                    <span className="load-editor">{editingLoad === exercise.id ? <form className="load-input" onSubmit={event => { event.preventDefault(); if(canConfirmLoad) saveExerciseLoad(exercise,loadReference,loadHistoryStripId); }}><span className="load-number-field"><input autoFocus type="number" min="0" step="any" value={loadDraft} placeholder="Registrar carga" onChange={e => setLoadDraft(e.target.value)} aria-label={`Carga executada de ${exercise.name}`} /><b>{loadParts.reference || "kg"}</b></span>{!loadValidation.valid && loadDraft && <small className="field-error">{loadValidation.message}</small>}<span className="load-input-actions"><button type="button" className="secondary" onClick={() => { setEditingLoad(null); setLoadDraft(""); }}>Cancelar</button><button type="submit" disabled={!canConfirmLoad}>{loadDraft.trim() ? "Registrar para esta execução" : "Limpar nesta execução"}</button></span></form> : <span className="current-load"><small>CARGA EXECUTADA</small><b>{current || "Sem registro"}</b><button ref={node => { loadEditButtons.current[loadHistoryStripId] = node; }} title="Registrar a carga realmente utilizada nesta execução" onClick={() => { setEditingLoad(exercise.id); setLoadDraft(current ? splitExerciseLoad(current).number : ""); }}>{current ? "Alterar carga" : "Registrar carga"}</button></span>}
                      {history.length > 0 && <WorkoutLoadHistoryStrip exerciseId={loadHistoryStripId} exerciseName={exercise.name} history={history} />}
                    </span>
                    <aside className={`exercise-note ${savedExerciseNote ? "has-note" : ""}`}>
                      {editingExerciseNote ? <>
                        <label htmlFor={`exercise-note-${block.id}-${exercise.id}`}>Observação pessoal</label>
                        <textarea id={`exercise-note-${block.id}-${exercise.id}`} autoFocus maxLength={EXERCISE_NOTE_MAX_LENGTH} rows={3} value={exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote} onChange={event => setExerciseNoteDrafts(current => ({ ...current, [exerciseNoteKeyValue]: event.target.value }))} />
                        <small>{(exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote).length}/{EXERCISE_NOTE_MAX_LENGTH}</small>
                        <span><button type="button" className="secondary" onClick={() => closeExerciseNote(exerciseNoteKeyValue)}>Cancelar</button><button type="button" onClick={() => persistExerciseNote(exerciseNoteKeyValue)}>Salvar</button></span>
                      </> : savedExerciseNote ? <>
                        <small>OBSERVAÇÃO PESSOAL</small><p>{savedExerciseNote}</p><span><button type="button" className="secondary" onClick={() => openExerciseNote(exerciseNoteKeyValue)}>Editar</button><button type="button" className="exercise-note-delete" onClick={() => deleteExerciseNote(exerciseNoteKeyValue)}>Apagar</button></span>
                      </> : <button type="button" className="exercise-note-add" onClick={() => openExerciseNote(exerciseNoteKeyValue)}>+ Observação</button>}
                    </aside>
                  </div>
                })}</div>
                {blockChanges.length > 0 && <div className="block-change-log" aria-label={`Alterações do bloco ${blockIndex+1}`}>
                  {blockChanges.map(change => <article key={change.id}><span aria-hidden="true">↻</span><div><small>EXERCÍCIO MODIFICADO PELO TREINADOR · {new Date(change.changedAt).toLocaleDateString("pt-BR")}</small><strong>{change.previousName} <b>→</b> {change.replacementName}</strong></div></article>)}
                </div>}
              </section> })}
            </div>

            </>)}
          </div>
        </section>
      )}

      {showWorkoutCompletionConfirmation && screen === "workout" && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !workoutCompletionSubmitting && !completedWorkoutSessions.current.has(currentWorkoutSession.executionId)) setShowWorkoutCompletionConfirmation(false); }}>
        <section className="library-exercise-modal library-exercise-confirm workout-completion-confirmation" role="dialog" aria-modal="true" aria-labelledby="workout-completion-title" onKeyDown={event => { if (event.key === "Escape" && !workoutCompletionSubmitting && !completedWorkoutSessions.current.has(currentWorkoutSession.executionId)) setShowWorkoutCompletionConfirmation(false); }}>
          {blockCompletion.kind === "empty" ? <>
            <h2 id="workout-completion-title">Nenhum bloco concluído</h2>
            <p>Este treino não pode ser concluído sem ao menos um bloco. Volte à execução ou abandone somente esta sessão.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" autoFocus onClick={() => setShowWorkoutCompletionConfirmation(false)}>Voltar ao treino</button><button type="button" className="remove-confirm-button" onClick={() => { if (window.confirm("Abandonar esta sessão sem registrar treino, XP ou frequência?")) abandonWorkout(); }}>Abandonar treino</button></div>
          </> : <>
            <h2 id="workout-completion-title">{blockCompletion.kind === "partial" ? "Encerrar treino parcial?" : "Concluir treino?"}</h2>
            {blockCompletion.kind === "partial" && <div className="partial-completion-review"><strong>{completedBlocks} de {currentBlocks.length} blocos concluídos</strong><dl><dt>Concluídos</dt><dd>{blockCompletion.completedBlocks.map(block => block.name).join(", ")}</dd><dt>Não concluídos</dt><dd>{blockCompletion.incompleteBlocks.map(block => block.name).join(", ")}</dd></dl><p>Somente os blocos concluídos contarão para métricas, cargas e conquistas de família. O treino continuará contando para 900 XP, frequência e avanço da prescrição.</p></div>}
            <p>Registro opcional. Marque o que acompanhou este treino.</p>
            <label className="workout-beverage-option"><input type="checkbox" checked={hadCoffee} disabled={workoutCompletionSubmitting} onChange={event => setHadCoffee(event.target.checked)} /> Tomei caf&eacute;</label>
            <label className="workout-beverage-option"><input type="checkbox" checked={hadTea} disabled={workoutCompletionSubmitting} onChange={event => setHadTea(event.target.checked)} /> Tomei ch&aacute;</label>
            <div className="library-exercise-actions"><button type="button" className="secondary" autoFocus={blockCompletion.kind === "partial"} disabled={workoutCompletionSubmitting} onClick={() => setShowWorkoutCompletionConfirmation(false)}>{blockCompletion.kind === "partial" ? "Voltar ao treino" : "Cancelar"}</button><button type="button" className="primary" autoFocus={blockCompletion.kind === "complete"} disabled={workoutCompletionSubmitting} onClick={() => void completeWorkout()}>{blockCompletion.kind === "partial" ? "Encerrar treino mesmo assim" : "Confirmar conclusão"}</button></div>
          </>}
        </section>
      </div>}

      {screen === "complete" && !assistedAccessInvalid && (
        <section className="complete-screen page-enter">
          <div className="complete-icon">✓</div>
          <p className="eyebrow">QUEST CONCLUÍDA</p>
          <h1>O trabalho foi feito.</h1>
          <p>{lastCompletedWorkout} foi concluído com sucesso.</p>
          <div className="reward"><small>RECOMPENSA</small><strong>+{lastXpReward.total.toLocaleString("pt-BR")} XP</strong><span>{lastXpReward.achievements>0?`Treino: +${lastXpReward.workout.toLocaleString("pt-BR")} XP · Conquistas: +${lastXpReward.achievements.toLocaleString("pt-BR")} XP`:`Treino concluído: +${lastXpReward.workout.toLocaleString("pt-BR")} XP`}</span></div>
          {completionPhase==="summary"&&<button className="primary" onClick={advanceWorkoutCompletion}>{completionAchievementItems.length>0?"Ver conquistas":isPractitionerTab?"Fechar treino":"Voltar \u00e0 sele\u00e7\u00e3o de personagens"}</button>}
        </section>
      )}

      {completionAchievementItems.length>0&&screen==="complete"&&completionPhase==="celebration"&&
        <AchievementNotificationDialog items={completionAchievementItems} completionXp={lastXpReward} busy={achievementNotificationBusy} onDefer={deferAchievementNotifications} onAcknowledge={confirmWorkoutAchievementCelebration} onOpenGallery={()=>confirmAchievementNotifications(true)}/>
      }
      {achievementNotificationItems.length>0&&screen!=="complete"&&currentRole==="practitioner"&&isPractitionerTab&&routedPractitionerProfile?.id===achievementGalleryProfile?.id&&
        <AchievementNotificationDialog items={achievementNotificationItems} busy={achievementNotificationBusy} onDefer={deferAchievementNotifications} onAcknowledge={()=>confirmAchievementNotifications(false)} onOpenGallery={()=>confirmAchievementNotifications(true)}/>
      }

      {pendingHistoryEntry && (
        <div className="modal-backdrop history-delete-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !historyDeleteBusy) setPendingHistoryDelete(null); }}>
          <section className="history-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="history-delete-title">
            <p className="eyebrow">{historyDeleteStep === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "EXCLUSÃO PERMANENTE"}</p>
            <h2 id="history-delete-title">{historyDeleteStep === "initial" ? "Excluir este registro?" : "Confirme a exclusão definitiva"}</h2>
            <div className="history-delete-identity"><time dateTime={pendingHistoryEntry.date}>{new Date(`${pendingHistoryEntry.date}T12:00:00`).toLocaleDateString("pt-BR")}</time><strong>{pendingHistoryEntry.letter} · {pendingHistoryEntry.workoutName}</strong></div>
            <p>{historyDeleteStep === "initial" ? "O snapshot desta sessão será excluído permanentemente. XP, frequência, ciclo, próximo treino e cargas consolidadas seguem a regra atual e não serão recalculados." : "Esta ação não possui quarentena e não poderá ser desfeita. Digite excluir para liberar o botão final."}</p>
            {historyDeleteStep === "final" && <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={historyDeleteConfirmation} onChange={event => setHistoryDeleteConfirmation(event.target.value)} /></label>}
            <div className="library-exercise-actions"><button type="button" className="secondary" disabled={historyDeleteBusy} onClick={() => { setPendingHistoryDelete(null); setHistoryDeleteConfirmation(""); }}>Cancelar</button>{historyDeleteStep === "initial" ? <button type="button" className="primary" onClick={() => setHistoryDeleteStep("final")}>Continuar</button> : <button type="button" className="history-delete-confirm" disabled={historyDeleteBusy || !matchesPermanentDeleteConfirmation(historyDeleteConfirmation)} onClick={() => void deleteWorkoutHistoryEntry(pendingHistoryEntry)}>{historyDeleteBusy ? "Excluindo…" : "Excluir definitivamente"}</button>}</div>
          </section>
        </div>
      )}

      {exerciseEdit && (
        <div className="modal-backdrop exercise-edit-backdrop" onClick={() => setExerciseEdit(null)}>
          <section className="exercise-edit-modal" role="dialog" aria-modal="true" aria-labelledby="exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição de exercício" onClick={() => setExerciseEdit(null)}>×</button>
            {exerciseEdit.step === "first-confirmation" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">↻</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 1ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Editar exercício?</h2></div></div>
              <div className="exercise-current-card"><small>EXERCÍCIO PRESCRITO</small><strong>{exerciseEdit.original.name}</strong><span>{formatExercisePrescription(exerciseEdit.original)}</span></div>
              <p className="exercise-edit-copy">Esta ação abre a troca somente para a prescrição atual de <b>{student.name}</b>. Todos os treinos já registrados continuam intactos.</p>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit(null)}>Cancelar</button><button type="button" className="primary" onClick={() => setExerciseEdit({...exerciseEdit,step:"master-pin"})}>Continuar com o Mestre</button></div>
            </> : exerciseEdit.step === "master-pin" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">⌾</span><div><p className="eyebrow">AUTORIZAÇÃO DO MESTRE</p><h2 id="exercise-edit-title">Digite o PIN do Mestre</h2></div></div>
              <p className="exercise-edit-copy">O praticante pode solicitar a adaptação, mas somente o Mestre pode liberar a alteração desta prescrição.</p>
              <label className="exercise-master-pin">PIN do Mestre<input autoFocus type="password" inputMode="numeric" maxLength={4} value={exerciseMasterPin} onChange={event => { setExerciseMasterPin(event.target.value.replace(/\D/g, "")); setExerciseMasterPinError(false); }} onKeyDown={event => { if (event.key === "Enter") verifyExerciseMasterPin(); }} /></label>
              {exerciseMasterPinError && <p className="field-error" role="alert">PIN do Mestre incorreto. Tente novamente.</p>}
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"first-confirmation"})}>Voltar</button><button type="button" className="primary" disabled={exerciseMasterPin.length !== 4} onClick={verifyExerciseMasterPin}>Autorizar edição</button></div>
            </> : exerciseEdit.step === "selection" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">⌕</span><div><p className="eyebrow">ESCOLHA DO SUBSTITUTO</p><h2 id="exercise-edit-title">Buscar novo exercício</h2></div></div>
              <p className="exercise-edit-copy">Digite qualquer parte do nome. A lista será filtrada a cada letra.</p>
              <div className="exercise-replacement-form">
                <div className="builder-field"><span className="builder-field-label">Novo exercício</span><ExerciseAutocomplete autoFocus exercise={exerciseEdit.draft} catalog={adminExercises} onNameChange={updateExerciseEditName} onSelect={selectExerciseReplacement} /></div>
                <ExercisePrescriptionEditor exercise={exerciseEdit.draft} onChange={draft => setExerciseEdit({...exerciseEdit,draft})} />
              </div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"first-confirmation"})}>Voltar</button><button type="button" className="primary" disabled={!exerciseEdit.draft.name.trim() || !validateExercisePrescription(exerciseEdit.draft).valid || normalizeExerciseSearch(exerciseEdit.draft.name) === normalizeExerciseSearch(exerciseEdit.original.name)} onClick={() => setExerciseEdit({...exerciseEdit,step:"final-confirmation"})}>Continuar</button></div>
            </> : <>
              <div className="exercise-edit-heading"><span aria-hidden="true">!</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 2ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Tem certeza?</h2></div></div>
              <div className="exercise-change-preview"><div><small>EXERCÍCIO ATUAL</small><strong>{exerciseEdit.original.name}</strong><span>{formatExercisePrescription(exerciseEdit.original)}</span></div><b aria-hidden="true">→</b><div><small>NOVO EXERCÍCIO</small><strong>{exerciseEdit.draft.name.trim()}</strong><span>{formatExercisePrescription(exerciseEdit.draft)}</span></div></div>
              <p className="exercise-edit-copy">Ao confirmar, o bloco será reaberto caso já esteja concluído. A mudança ficará registrada abaixo dele como uma alteração feita pelo treinador.</p>
              <div className="history-safety-note"><span aria-hidden="true">◇</span><div><strong>O histórico está protegido</strong><small>Sessões anteriores com {exerciseEdit.original.name} não serão alteradas.</small></div></div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"selection"})}>Voltar</button><button type="button" className="primary" onClick={confirmExerciseReplacement}>Sim, confirmar alteração</button></div>
            </>}
          </section>
        </div>
      )}

      {workoutEditLoading && <section className="workout-creator-page page-enter"><div className="workout-creator-content workout-creator-loading" role="status"><p className="eyebrow">CRIADOR DE TREINOS</p><h1>Carregando treino selecionado…</h1></div></section>}

      {workoutBuilderVisible && !workoutEditLoading && (!workoutCreatorStandalone || trainerAuthorized) && (
        <div className={workoutCreatorStandalone ? "workout-creator-page page-enter" : "modal-backdrop"} onClick={workoutCreatorStandalone ? undefined : closeWorkoutBuilder}>
          <section className={workoutCreatorStandalone ? "grimoire-modal workout-creator-content" : "grimoire-modal"} onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={closeWorkoutBuilder}>×</button>
            <div className="grimoire-title"><span aria-hidden="true">📖</span><div><p className="eyebrow">BIBLIOTECA DE TREINOS</p><h2>{workoutDraft.id ? "Editar treino" : duplicatingWorkoutName ? "Duplicar treino" : "Novo treino"}</h2>{duplicatingWorkoutName && <small className="duplicate-workout-source">Baseado em “{duplicatingWorkoutName}” · edite antes de salvar a nova cópia</small>}</div></div>
            <form className="grimoire-form" onSubmit={saveGrimoireWorkout}>
              <div className="grimoire-fields">
                <label>Nome do treino<input value={workoutDraft.name} onChange={e => setWorkoutDraft({...workoutDraft, name:e.target.value})} placeholder="Ex.: Força de Base" /></label>
                <label>Nível do treino<select value={workoutDraft.tier} onChange={e => setWorkoutDraft({...workoutDraft, tier:e.target.value as WorkoutTier})}>{workoutTiers.map(tier => <option value={tier.value} key={tier.value}>{tier.label}</option>)}</select></label>
              </div>
              <div className="block-builder-list">
                {workoutDraft.blocks.map((block,blockIndex) => <section className="block-builder-card" key={block.id}>
                  <header><span>{String(blockIndex+1).padStart(2,"0")}</span><label>Nome do bloco<input value={block.name} onChange={e => updateWorkoutBlock(block.id,{name:e.target.value})} placeholder={`Bloco ${blockIndex+1}`} /></label><label className="rounds-field">Voltas<input type="number" min="1" max="20" value={block.rounds} onChange={e => updateWorkoutBlock(block.id,{rounds:Number(e.target.value)})} /></label>{workoutDraft.blocks.length > 1 && <button type="button" className="remove-button" onClick={() => removeWorkoutBlock(block.id)}>Remover bloco</button>}</header>
                  <div className="builder-exercises">{block.exercises.map((exercise,index) => <div className="builder-exercise-row" key={exercise.id}><span>{index+1}</span><div className="builder-field"><span className="builder-field-label">Exercício</span><ExerciseAutocomplete exercise={exercise} catalog={adminExercises} onNameChange={(value) => { const exact=adminExercises.find(item => normalizeExerciseSearch(item.name) === normalizeExerciseSearch(value)); updateBlockExercise(block.id,exercise.id,exact ? prescriptionFieldsFromCatalog(exact,exercise) : {name:value,catalogExerciseId:undefined}); }} onSelect={(item) => updateBlockExercise(block.id,exercise.id,prescriptionFieldsFromCatalog(item,exercise))} /></div><ExercisePrescriptionEditor exercise={exercise} showValidation={workoutSaveAttempted} onChange={next => updateBlockExercise(block.id,exercise.id,next)} /><button type="button" className="remove-button" onClick={() => removeBlockExercise(block.id,exercise.id)}>Remover</button></div>)}</div>
                  <button type="button" className="add-exercise-button" onClick={() => addExerciseToBlock(block.id)}>+ Adicionar exercício ao bloco</button>
                </section>)}
              </div>
              <button type="button" className="add-block-button" onClick={addWorkoutBlock}>+ Adicionar novo bloco</button>
              {workoutSaveNotice && <p className="history-notice" role="status">{workoutSaveNotice}</p>}
              <div className="form-actions"><button type="button" className="secondary" onClick={closeWorkoutBuilder}>Voltar</button><button className="primary" type="submit" disabled={savingWorkout}>{savingWorkout ? "Salvando…" : workoutDraft.id ? "Salvar alterações" : duplicatingWorkoutName ? "Salvar cópia" : "Adicionar à biblioteca"}</button></div>
            </form>
          </section>
        </div>
      )}

      {showNewPractitioner && canManagePractitionerRegistration(practitionerRegistrationAccess) && (
        <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closePractitionerRegistration(); }}>
          <section className="practitioner-modal" role="dialog" aria-modal="true" aria-labelledby="practitioner-form-title">
            <button type="button" className="modal-close" aria-label="Fechar cadastro" disabled={practitionerSaving} onClick={closePractitionerRegistration}>×</button>
            <p className="eyebrow">GESTÃO DE PERFIS</p>
            <h2 id="practitioner-form-title">{practitionerDraft.id ? "Editar praticante" : "Novo praticante"}</h2>
            <form className="practitioner-form" onSubmit={addStudent} noValidate>
              <div className="practitioner-form-grid"><div className="practitioner-form-data">
              <label>Nome completo *<input ref={practitionerNameInput} maxLength={120} value={practitionerDraft.name} onChange={e => setPractitionerDraft({...practitionerDraft,name:e.target.value})} aria-invalid={Boolean(practitionerFormErrors.name)} />{practitionerFormErrors.name && <small className="field-error">{practitionerFormErrors.name}</small>}</label>
              <label>Data de nascimento *<input type="date" max={civilToday()} value={practitionerDraft.birthDate} onClick={event=>event.currentTarget.showPicker?.()} onChange={e => setPractitionerDraft({...practitionerDraft,birthDate:e.target.value})} aria-invalid={Boolean(practitionerFormErrors.birthDate)} />{practitionerFormErrors.birthDate && <small className="field-error">{practitionerFormErrors.birthDate}</small>}</label>
              <label>PIN *<input inputMode="numeric" autoComplete="off" maxLength={4} value={practitionerDraft.pin} onChange={e => setPractitionerDraft({...practitionerDraft,pin:e.target.value.replace(/\D/g,"").slice(0,4)})} aria-invalid={Boolean(practitionerFormErrors.pin)} />{practitionerFormErrors.pin && <small className="field-error">{practitionerFormErrors.pin}</small>}</label>
              <label>Conselheiro vinculado<select value={practitionerDraft.counselorId} onChange={e => setPractitionerDraft({...practitionerDraft,counselorId:e.target.value})}><option value="">Sem vínculo</option>{validCounselors(teachers).map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</select>{practitionerFormErrors.counselorId && <small className="field-error">{practitionerFormErrors.counselorId}</small>}</label>
              </div><div className="practitioner-form-identity">
              <label>Classe *<select value={practitionerDraft.className} onChange={e=>setPractitionerDraft({...practitionerDraft,className:e.target.value})} aria-invalid={Boolean(practitionerFormErrors.className)}>{trainingClasses.map(className=>{const option=resolveAvatarClass(className)!;const incompatible=practitionerDraft.avatarGender==="male"&&!option.genders.includes("male");return <option key={option.id} value={className} disabled={incompatible}>{className}{incompatible ? " — somente feminino" : ""}</option>})}</select>{practitionerFormErrors.className && <small className="field-error">{practitionerFormErrors.className}</small>}</label>
              <fieldset className="avatar-choice"><legend>Gênero *</legend>{(["female","male"] as const).map(gender => {const incompatible=!resolveAvatarClass(practitionerDraft.className)?.genders.includes(gender);return <button type="button" key={gender} disabled={incompatible} title={incompatible ? "Cunhã está disponível somente com o gênero feminino." : undefined} className={practitionerDraft.avatarGender === gender ? "selected" : ""} aria-pressed={practitionerDraft.avatarGender === gender} onClick={() => setPractitionerDraft({...practitionerDraft,avatarGender:gender})}><span className="avatar-choice-visual"><GameAvatar className={practitionerDraft.className} gender={gender} level={practitionerDraft.id ? adminStudents.find(item=>item.id===practitionerDraft.id)?.level : 1} size="small" /></span><span className="avatar-choice-copy"><strong>{gender === "female" ? "Feminino" : "Masculino"}</strong><small>{incompatible ? "Indisponível para esta classe" : practitionerDraft.className}</small></span></button>})}</fieldset>
              {practitionerFormErrors.avatarGender && <p className="field-error" role="alert">{practitionerFormErrors.avatarGender}</p>}
              </div></div>
              {!practitionerDraft.id && <p className="practitioner-initial-state">Início: Aprendiz · nível 1 · 0 XP · PIN 0000</p>}
              {practitionerFormErrors.form && <p className="history-notice" role="alert">{practitionerFormErrors.form}</p>}
              <div className="form-actions"><button type="button" className="secondary" disabled={practitionerSaving} onClick={closePractitionerRegistration}>Cancelar</button><button className="primary" type="submit" disabled={practitionerSaving}>{practitionerSaving ? "Salvando…" : "Salvar praticante"}</button></div>
            </form>
          </section>
        </div>
      )}

      {pinEditingPractitioner && canManagePractitionerRegistration(practitionerRegistrationAccess) && (
        <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closePractitionerPinDialog(); }}>
          <section ref={pinEditDialog} className="practitioner-pin-modal" role="dialog" aria-modal="true" aria-labelledby="pin-edit-title" onKeyDown={handlePractitionerPinDialogKeyDown}>
            <button type="button" className="modal-close" aria-label="Fechar edição do PIN" onClick={closePractitionerPinDialog}>×</button>
            <p className="eyebrow">GESTÃO DE PERFIS</p><h2 id="pin-edit-title">Editar PIN</h2>
            <p>Praticante: <strong>{pinEditingPractitioner.name}</strong></p>
            <form onSubmit={savePractitionerPin} noValidate>
              <label htmlFor="pin-edit-new">NOVO PIN</label><input ref={pinEditFirstInput} id="pin-edit-new" type="password" inputMode="numeric" autoComplete="new-password" value={pinDraft.pin} onChange={event => { setPinDraft({...pinDraft,pin:event.target.value}); setPinEditErrors({}); }} aria-invalid={Boolean(pinEditErrors.pin)} aria-describedby={pinEditErrors.pin ? "pin-edit-new-error" : undefined} />
              {pinEditErrors.pin && <small className="field-error" id="pin-edit-new-error" role="alert">{pinEditErrors.pin}</small>}
              <label htmlFor="pin-edit-confirmation">CONFIRMAR NOVO PIN</label><input id="pin-edit-confirmation" type="password" inputMode="numeric" autoComplete="new-password" value={pinDraft.confirmation} onChange={event => { setPinDraft({...pinDraft,confirmation:event.target.value}); setPinEditErrors({}); }} aria-invalid={Boolean(pinEditErrors.confirmation)} aria-describedby={pinEditErrors.confirmation ? "pin-edit-confirmation-error" : undefined} />
              {pinEditErrors.confirmation && <small className="field-error" id="pin-edit-confirmation-error" role="alert">{pinEditErrors.confirmation}</small>}
              {pinEditErrors.form && <p className="field-error" role="alert">{pinEditErrors.form}</p>}
              <div className="form-actions"><button type="button" className="secondary" onClick={closePractitionerPinDialog}>CANCELAR</button><button type="submit" className="primary">CONFIRMAR</button></div>
            </form>
          </section>
        </div>
      )}

      {workoutCreatorExitConfirmation && (
        <div className="modal-backdrop">
          <section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true" aria-labelledby="discard-workout-title">
            <h2 id="discard-workout-title">Descartar alterações não salvas?</h2>
            <p>O treino ainda não foi salvo. Cancelar mantém todos os dados preenchidos.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setWorkoutCreatorExitConfirmation(false)}>Cancelar</button><button type="button" className="remove-confirm-button" onClick={() => { setWorkoutDraftInitial(JSON.stringify(workoutDraft)); finishClosingWorkoutBuilder(); }}>Descartar e sair</button></div>
          </section>
        </div>
      )}

      {pendingPrescriptionConfirmation && (
        <div className="modal-backdrop prescription-confirmation-backdrop" onMouseDown={event => closeOnDirectBackdrop(event, closePrescriptionConfirmation)}>
          <section className="prescription-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="prescription-confirmation-title">
            <button type="button" className="modal-close" aria-label="Fechar confirmação de prescrição" disabled={prescriptionConfirmationBusy} onClick={closePrescriptionConfirmation}>×</button>
            <p className="eyebrow">CONFIRMAR PRESCRIÇÃO</p>
            <h2 id="prescription-confirmation-title">Revisar sequência</h2>
            <p>Você está prestes a prescrever esta sequência para <strong>{pendingPrescriptionConfirmation.studentName}</strong>.</p>
            <p className="prescription-final-line"><strong>{pendingPrescriptionConfirmation.studentName} · {sequenceLabel(pendingPrescriptionConfirmation.workoutIds.length)} · {pendingPrescriptionConfirmation.totalCycles} ciclos · {pendingPrescriptionConfirmation.totalCycles * pendingPrescriptionConfirmation.workoutIds.length} sessões</strong></p>
            {cyclePlans[pendingPrescriptionConfirmation.studentName] && (() => { const previous=normalizeCyclePlan(cyclePlans[pendingPrescriptionConfirmation.studentName]); const total=previous.totalCycles*previous.workoutIds.length; return previous.completed.length < total ? <p className="prescription-replacement-warning" role="alert">Esta prescrição substituirá a sequência ativa. Progresso atual: {previous.completed.length} de {total} sessões. O histórico já realizado permanece preservado.</p> : null; })()}
            <div className="prescription-confirmation-summary"><span><small>QUANTIDADE</small><strong>{prescriptionCountLabel(pendingPrescriptionConfirmation.workoutIds.length)}</strong></span><span><small>CICLOS</small><strong>{pendingPrescriptionConfirmation.totalCycles}</strong></span></div>
            <div className="prescription-confirmation-list" aria-label="Treinos na ordem da prescrição"><small>NESTA ORDEM</small><ol>{pendingPrescriptionConfirmation.workouts.map((workout,index) => <li key={`${workout.id}-${index}`}><b>{index+1}</b><span>{workout.name}</span></li>)}</ol></div>
            <p className="prescription-confirmation-warning">Confirme se estes são os treinos e a ordem correta.</p>
            {prescriptionConfirmationError && <p className="history-notice" role="alert">{prescriptionConfirmationError}</p>}
            <div className="prescription-confirmation-actions"><button ref={prescriptionCancelRef} type="button" className="secondary" disabled={prescriptionConfirmationBusy} onClick={closePrescriptionConfirmation}>Cancelar</button><button type="button" className="primary" disabled={prescriptionConfirmationBusy} onClick={confirmCyclePrescription}>{prescriptionConfirmationBusy ? "Prescrevendo…" : "Confirmar prescrição"}</button></div>
          </section>
        </div>
      )}

      {!route.masterConsultation && !workoutCreatorStandalone && mountAdministrativePanel && (
        <div className={trainerStandalone ? "trainer-page-shell page-enter" : "modal-backdrop"} onClick={trainerStandalone ? undefined : closeTrainerArea}>
          <section className={`admin-modal role-${currentRole} ${trainerStandalone ? "trainer-page" : ""}`} onClick={e => e.stopPropagation()}>
            {!trainerStandalone && <button className="modal-close" onClick={closeTrainerArea}>×</button>}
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

            {adminTab === "achievements" && currentRole === "guild-master" && trainerAuthorized && can(currentRole,"achievements:manage") && <MasterAchievementLibrary role={currentRole} catalog={masterAchievementCatalog} onChange={changeMasterAchievementCatalog} specialAccess={{role:currentRole,hasManagementPermission:can(currentRole,"achievements:manage"),authenticated:administrativeAuthPhase==="authenticated",panelAuthorized:mountAdministrativePanel&&adminTab==="achievements"}} controlledProfiles={specialAchievementProfiles} onXpProfilesChanged={()=>emitStoredState("rpg-terra-practitioners")} />}
            {adminTab === "tracking" && <PractitionerTracking
              authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"tracking:view")}
              items={trackingDashboards}
              evaluationDate={localIsoDate()}
              onOpenProfile={chooseStudent}
              onOpenRecord={openTrackedWorkoutRecord}
              records={allWorkoutHistory}
              profiles={adminStudents}
              teachers={teachers}
              exerciseCatalog={adminExercises}
            />}

            {adminTab === "exercises" && (
              <div className="admin-workspace">
                <form className="admin-form" onSubmit={addExercise}>
                  <div><p className="eyebrow">BIBLIOTECA</p><h3>Cadastrar exercício</h3></div>
                  <label>Nome *<input value={newExercise.name} onChange={e=>setNewExercise({...newExercise,name:e.target.value})} placeholder="Ex.: Goblet squat" /></label>
                  <label>Lateralidade *<select aria-label="Exercício unilateral ou bilateral" value={newExercise.laterality} onChange={e=>setNewExercise({...newExercise,laterality:e.target.value as "bilateral"|"unilateral"})}><option value="bilateral">Bilateral</option><option value="unilateral">Unilateral</option></select></label>
                  <label>Tipo de medida *<select value={newExercise.measureType} onChange={e=>setNewExercise({...newExercise,measureType:e.target.value as ExerciseMeasureType})}><option value="repetitions">Repetições</option><option value="time">Tempo</option><option value="distance">Distância</option></select></label>
                  <details className="exercise-optional-fields" key={exerciseFormResetKey}><summary>Classificação e instrução</summary><div className="exercise-classification-fields">{(["equipment","movementPattern","category"] as SingleExerciseFilterType[]).map(type=><label key={type}>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":"Categoria"}<select value={newExercise[exerciseFilterField(type)]||""} onChange={e=>setNewExercise({...newExercise,[exerciseFilterField(type)]:e.target.value})}><option value="">Sem classificação</option>{exerciseFilterOptions[type].filter(option=>!option.archived).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>)}<label className="checkbox-field"><input type="checkbox" checked={newExercise.isTestData===true} onChange={e=>setNewExercise({...newExercise,isTestData:e.target.checked})} />Dado de teste</label><label>Instrução <small>{String(newExercise.instruction||"").length}/{EXERCISE_INSTRUCTION_LIMIT}</small><textarea maxLength={EXERCISE_INSTRUCTION_LIMIT} value={newExercise.instruction||""} onChange={e=>setNewExercise({...newExercise,instruction:e.target.value})} /></label></div></details>
                  <AchievementFamilyChoice key={exerciseFormResetKey} selectedIds={newExercise.achievementFamilyIds||[]} options={exerciseFilterOptions.achievementFamily} onChange={ids=>setNewExercise({...newExercise,achievementFamilyIds:ids})} />
                  <button className="primary" type="submit">Salvar</button>
                </form>
                <div className="admin-list exercise-library-list">
                  {exerciseLibraryNotice&&<p className="history-notice" role="status">{exerciseLibraryNotice}</p>}{legacyExerciseDuplicates.length>0&&<p className="history-notice">Duplicidades legadas preservadas: {legacyExerciseDuplicates.map(group=>group.map((item:AdminExercise)=>item.name).join(" / ")).join(", ")}.</p>}
                  <div className="exercise-library-nav"><button type="button" className={exerciseLibraryView==="active"?"active":""} onClick={()=>setExerciseLibraryView("active")}>Biblioteca ({adminExercises.length})</button><button type="button" className={exerciseLibraryView==="quarantine"?"active":""} onClick={()=>setExerciseLibraryView("quarantine")}>Quarentena ({exerciseQuarantine.length})</button><button type="button" className={exerciseLibraryView==="filters"?"active":""} onClick={()=>setExerciseLibraryView("filters")}>Gerenciar filtros</button></div>
                  {exerciseLibraryView==="active"&&<><div className="exercise-list-toolbar"><div><strong>Biblioteca de exercícios</strong><small>{visibleAdminExercises.length} resultado(s)</small></div><label>Busca<input value={exerciseSearch} onChange={e=>setExerciseSearch(e.target.value)} placeholder="Buscar por nome" /></label><label>Organizar<select value={exerciseSortMode} onChange={e=>setExerciseSortMode(e.target.value as any)}><option value="alphabetical">Ordem alfabética</option><option value="category">Por categoria</option></select></label><button type="button" className="secondary" onClick={resetExerciseListView}>Limpar filtros</button></div><div className="exercise-filter-groups">{(["equipment","movementPattern","category","achievementFamily"] as const).map(type=><fieldset key={type}><legend>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":type==="category"?"Categoria":"Família de conquista"}</legend>{exerciseFilterOptions[type].filter((o:any)=>!o.archived).map((o:any)=><label key={o.id}><input type="checkbox" checked={exerciseFilters[type].includes(o.id)} onChange={()=>toggleExerciseFilter(type,o.id)} />{o.label}</label>)}</fieldset>)}</div>{visibleAdminExercises.length?visibleAdminExercises.map((item,index)=><div className="admin-row exercise-admin-row" key={item.id}><span className="exercise-glyph">{String(index+1).padStart(2,"0")}</span><div><ExerciseListHeading exercise={item} families={exerciseFilterOptions.achievementFamily} showLaterality /><small>{item.measureType==="time"?"Tempo":item.measureType==="distance"?"Distância":"Repetições"}{item.instruction?" · com instrução":""}{(item.achievementFamilyIds||[]).length?` · ${(item.achievementFamilyIds||[]).map(id=>exerciseFilterOptions.achievementFamily.find(option=>option.id===id)?.label||id).join(", ")}`:""}</small></div><div className="exercise-row-actions"><button type="button" className="secondary" onClick={()=>setEditingAdminExercise({...item,laterality:exerciseLaterality(item)})}>Editar</button><button type="button" className="secondary" onClick={()=>duplicateAdminExercise(item)}>Duplicar</button><button type="button" className="remove-button" onClick={()=>setPendingExerciseRemoval(item)}>Remover</button></div></div>):<div className="exercise-filter-empty"><strong>Nenhum exercício com estes filtros</strong></div>}</>}
                  {exerciseLibraryView==="quarantine"&&<div className="exercise-quarantine-list">{exerciseQuarantine.length?exerciseQuarantine.map((entry:any)=><article key={entry.exercise.id}><div><small>EM QUARENTENA</small><ExerciseListHeading exercise={entry.exercise} families={exerciseFilterOptions.achievementFamily} /><span>ID preservado</span></div><button type="button" className="secondary" onClick={()=>restoreAdminExercise(entry.exercise.id)}>Restaurar</button><button type="button" className="remove-button" onClick={()=>{setPendingExercisePermanentDelete(entry.exercise.id);setExerciseDeleteConfirmation("")}}>Excluir definitivamente</button></article>):<div className="exercise-filter-empty"><strong>A quarentena está vazia</strong></div>}</div>}
                  {exerciseLibraryView==="filters"&&<div className="exercise-filter-manager"><p>As opções possuem IDs estáveis. Arquivadas permanecem nos exercícios existentes.</p>{(["equipment","movementPattern","category","achievementFamily"] as const).map(type=><section key={type}><header><strong>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":type==="category"?"Categoria":"Família de conquista"}</strong><button type="button" className="secondary" onClick={()=>manageExerciseFilter(type,"add")}>Adicionar opção</button></header>{exerciseFilterOptions[type].map((option:any)=><div key={option.id}><span>{option.label}{option.archived&&<em> ARQUIVADA</em>}</span><button type="button" onClick={()=>manageExerciseFilter(type,"rename",option)}>Renomear</button><button type="button" onClick={()=>manageExerciseFilter(type,option.archived?"restore":"archive",option)}>{option.archived?"Restaurar":"Arquivar"}</button><button type="button" className="remove-button" onClick={()=>manageExerciseFilter(type,"delete",option)}>Excluir</button></div>)}</section>)}</div>}
                </div>
              </div>
            )}

            {adminTab === "workouts" && (
              <div className="workouts-admin">
                {workoutLibraryNotice && <p className="history-notice" role="status">{workoutLibraryNotice}</p>}
                {completedCyclePlans.some(([name]) => prescriptionStudents.some(item => item.name === name)) && <div className="cycle-alert"><span aria-hidden="true">!</span><div><strong>Ciclos concluídos</strong><div className="cycle-alert-actions">{completedCyclePlans.filter(([name]) => prescriptionStudents.some(item => item.name === name)).map(([name]) => <button type="button" key={name} onClick={() => focusPrescriptionStudent(name)}>{name} aguarda nova prescrição</button>)}</div></div></div>}
                <form className="sequence-prescription" onSubmit={prescribeCycles}>
                  <div className="prescription-heading"><div><p className="eyebrow">PRESCRIÇÃO INDIVIDUAL</p><h3>Montar sequência de treinos</h3><small>Escolha de 1 a 4 treinos. A ordem selecionada define A, B, C e D.</small></div><div className="sequence-summary"><small>SEQUÊNCIA ATUAL</small><strong>{cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : "—"}</strong></div></div>
                  {prescriptionStudents.length ? <><div className="prescription-fields"><label>Praticante<select value={cyclePrescription.student} onChange={e => selectPrescriptionStudent(e.target.value)}>{prescriptionStudents.map(item=><option key={item.name}>{item.name}</option>)}</select></label><label>Número de ciclos<input type="number" min="1" max="20" value={cyclePrescription.totalCycles} onChange={e=>{markPrescriptionEdited();setCyclePrescription({...cyclePrescription,totalCycles:Number(e.target.value)})}} /></label></div>
                  <div className="workout-picker">
                    <div className="list-heading"><strong>Selecione os treinos da sequência</strong><small>{cyclePrescription.workoutIds.length}/4 escolhidos</small></div>
                    <div className="prescription-picker-controls"><label>Buscar treino<input ref={prescriptionSearchRef} type="search" value={prescriptionSearch} onChange={event => setPrescriptionSearch(event.target.value)} placeholder="Buscar por nome" /></label><button type="button" className="secondary" disabled={!prescriptionSearch} onClick={() => setPrescriptionSearch("")}>Limpar busca</button><label>Nível<select value={prescriptionTier} onChange={event => setPrescriptionTier(event.target.value as WorkoutTier | "all")}><option value="all">Todos os níveis</option>{workoutTiers.map(tier => <option key={tier.value} value={tier.value}>{tier.label}</option>)}</select></label></div>
                    {selectedPickerWorkouts.length > 0 && <><h4 className="picker-group-heading">Selecionados na ordem A–D</h4><div className="workout-picker-grid">{selectedPickerWorkouts.map((workout, index) => <button type="button" className="selected" aria-pressed={true} key={workout.id} onClick={() => togglePrescriptionWorkout(workout.id)}><span>{workoutLetters[index]}</span><div><strong title={workout.name}>{workout.name}</strong><small>{workoutTierMeta(normalizeWorkoutTier(workout.tier)).label} · {workout.blocks.length} blocos · {workout.blocks.reduce((sum, block) => sum + block.exercises.length, 0)} exercícios{currentPrescriptionPlan?.workoutIds.includes(workout.id) ? " · Na prescrição atual" : ""}</small></div><b>Selecionado</b></button>)}</div></>}
                    <h4 className="picker-group-heading">Outros treinos</h4>
                    {filteredPickerWorkouts.length ? <div className="workout-picker-grid">{filteredPickerWorkouts.map(workout => <button type="button" aria-pressed={false} key={workout.id} onClick={() => togglePrescriptionWorkout(workout.id)}><span>+</span><div><strong title={workout.name}>{workout.name}</strong><small>{workoutTierMeta(normalizeWorkoutTier(workout.tier)).label} · {workout.blocks.length} blocos · {workout.blocks.reduce((sum, block) => sum + block.exercises.length, 0)} exercícios{currentPrescriptionPlan?.workoutIds.includes(workout.id) ? " · Na prescrição atual" : ""}</small></div><b>Adicionar</b></button>)}</div> : <p className="picker-empty" role="status">Nenhum treino encontrado para a busca e o nível selecionados.</p>}
                  </div>
                  {cyclePrescription.workoutIds.length > 0 && <div className="sequence-order"><small>ORDEM DA SEQUÊNCIA</small><div>{cyclePrescription.workoutIds.map((id,index) => { const workout=workoutLibrary.find(item=>item.id===id); return <span key={id}><b>{workoutLetters[index]}</b><em>{workout?.name || "Treino"}</em><i><button type="button" aria-label={`Mover ${workout?.name} para a esquerda`} disabled={index===0} onClick={()=>movePrescriptionWorkout(index,-1)}>←</button><button type="button" aria-label={`Mover ${workout?.name} para a direita`} disabled={index===cyclePrescription.workoutIds.length-1} onClick={()=>movePrescriptionWorkout(index,1)}>→</button></i></span> })}</div></div>}
                  <div className="prescription-actions"><p><strong>{cyclePrescription.student}</strong> · {cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : "Sem treinos"} · {cyclePrescription.totalCycles} ciclos × {cyclePrescription.workoutIds.length} treinos = <strong>{cyclePrescription.totalCycles*cyclePrescription.workoutIds.length} sessões</strong></p><button type="button" className="secondary" disabled={!cyclePrescription.workoutIds.length} onClick={clearPrescriptionSequence}>Limpar sequência</button><button ref={prescriptionSubmitRef} className="primary" type="submit" disabled={!cyclePrescription.student || cyclePrescription.workoutIds.length===0}>Prescrever sequência {cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : ""}</button></div>
                  {prescriptionNotice && <div className="prescription-sync-confirmation" role="status" aria-live="polite"><span>✓</span><div><strong>Prescrição sincronizada</strong><small>{prescriptionNotice}</small></div></div>}</> : <div className="counselor-empty"><strong>{relevantPrescriptionConflicts ? "Praticantes indisponíveis por conflito de responsabilidade" : currentRole === "guild-master" ? "Nenhum praticante disponível para o Mestre" : "Nenhum praticante vinculado a este Conselheiro"}</strong><small>{currentRole === "guild-master" ? "Os praticantes vinculados a Conselheiros ativos permanecem disponíveis nas áreas de supervisão." : "O Mestre da Guilda precisa criar um vínculo antes que este Conselheiro possa prescrever treinos."} A Biblioteca geral permanece disponível abaixo.</small></div>}
                </form>
                <div className="section-toolbar prescription-section-title"><div><strong>Prescrições em andamento</strong><small>Progresso das sequências atuais</small></div></div><div className="student-cycle-list">{accessibleAdminStudents.map(item=>{ const rawPlan=cyclePlans[item.name]; if(!rawPlan) return null; const plan=normalizeCyclePlan(rawPlan); const count=plan.workoutIds.length; const total=plan.totalCycles*count; const nextIndex=plan.completed.length%count; const nextId=plan.workoutIds[nextIndex]; const nextTemplate=plan.workoutSnapshots?.[nextId] || workoutLibrary.find(workout=>workout.id===nextId) || workoutQuarantine.find(entry=>entry.workout.id===nextId)?.workout || workoutArchiveSnapshots[nextId]; const archived=!workoutLibrary.some(workout=>workout.id===nextId) && Boolean(nextTemplate); return <div key={item.name}><strong>{item.name} · {sequenceLabel(count)}</strong><span>{Math.min(plan.completed.length,total)} / {total} treinos</span><progress max={total} value={plan.completed.length} /><small>{plan.completed.length >= total ? "Ciclo concluído · prescrever novos treinos" : `Próximo: ${workoutLetters[nextIndex]} · ${nextTemplate?.name || "Treino"}${archived ? " · MODELO ARQUIVADO" : ""}`}</small></div>})}</div>
                <div className="section-toolbar"><div><strong>{workoutQuarantineView ? "Quarentena de treinos" : "Biblioteca de treinos"}</strong><small>{workoutQuarantineView ? "Restaure modelos ou exclua definitivamente os não essenciais" : "Crie modelos universais com blocos, voltas, exercícios e repetições"}</small></div><span className="workout-quarantine-toolbar">{currentRole === "guild-master" && <button type="button" className="secondary" onClick={() => setWorkoutQuarantineView(!workoutQuarantineView)}>{workoutQuarantineView ? "Voltar à Biblioteca" : `Quarentena (${workoutQuarantine.length})`}</button>}{!workoutQuarantineView && <button className="primary" onClick={() => openWorkoutBuilder()}>+ Novo treino</button>}</span></div>
                {workoutQuarantineView ? <div className="workout-quarantine-grid">{workoutQuarantine.length ? workoutQuarantine.map(entry => <article className="workout-quarantine-card" key={entry.workout.id}><header><div><small>ARQUIVADO EM {new Date(entry.archivedAt).toLocaleDateString("pt-BR")}</small><strong>{entry.workout.name}</strong></div><em className={`workout-tier-badge ${normalizeWorkoutTier(entry.workout.tier)}`}>{workoutTierMeta(normalizeWorkoutTier(entry.workout.tier)).label}</em></header><p>{entry.workout.blocks.length} blocos · {entry.workout.blocks.reduce((total,block)=>total+block.exercises.length,0)} exercícios · ID preservado</p>{entry.essential && <strong className="archived-model">TREINO ESSENCIAL · exclusão permanente protegida</strong>}<footer><button type="button" className="secondary" onClick={() => restoreQuarantinedWorkout(entry.workout.id)}>Restaurar treino</button><button type="button" className="remove-button" disabled={entry.essential} onClick={() => { setPendingWorkoutPermanentDelete(entry.workout.id); setWorkoutDeleteConfirmation(""); }}>Excluir permanentemente</button></footer></article>) : <div className="quarantine-empty"><strong>A quarentena está vazia</strong></div>}</div> : <>
                <div className="workout-tier-filter" role="group" aria-label="Filtrar biblioteca por nível do treino">
                  {workoutTiers.map(tier => {
                    const active = workoutTierFilter === tier.value;
                    const count = workoutLibrary.filter(workout => normalizeWorkoutTier(workout.tier) === tier.value).length;
                    return <button type="button" className={`${tier.value} ${active ? "active" : ""}`} aria-pressed={active} title={tier.description} key={tier.value} onClick={() => setWorkoutTierFilter(active ? "all" : tier.value)}><span><strong>{tier.label}</strong><small>{tier.description}</small></span><b>{count}</b></button>;
                  })}
                  <p>{workoutTierFilter === "all" ? "Todos os níveis estão visíveis." : `Exibindo somente treinos ${workoutTierMeta(workoutTierFilter).label}. Clique novamente no nível ativo para ver todos.`}</p>
                </div>
                {visibleWorkoutLibrary.length ? <div className="workout-library-grid">{visibleWorkoutLibrary.map((workout,index) => { const tier=normalizeWorkoutTier(workout.tier); const exerciseCount=workout.blocks.reduce((sum,block)=>sum+block.exercises.length,0); const inUse=workoutInUse(workout.id); return <article className={`tier-${tier}`} key={workout.id}><header><span>{String(index+1).padStart(2,"0")}</span><div><strong>{workout.name}</strong><small>Treino universal{inUse ? " · em prescrição" : ""}</small></div><em className={`workout-tier-badge ${tier}`}>{workoutTierMeta(tier).label}</em></header><div className="template-stats"><span><b>{workout.blocks.length}</b> blocos</span><span><b>{exerciseCount}</b> exercícios</span></div><div className="template-blocks">{workout.blocks.map((block,blockIndex)=><p key={block.id}><b>{blockIndex+1}</b><span>{block.name}</span><small>{block.rounds}× · {block.exercises.length} exercícios</small></p>)}</div><footer><button type="button" className="secondary workout-preview-button" aria-label={`Visualizar ${workout.name}`} onClick={()=>setPreviewWorkout(workout)}>Visualizar</button><button type="button" className="secondary" onClick={()=>openWorkoutBuilder(workout)}>Editar</button><button type="button" className="duplicate-workout-button" aria-label={`Duplicar ${workout.name}`} onClick={()=>duplicateWorkout(workout)}>Duplicar</button><button type="button" className="remove-button" title="Enviar treino para a quarentena" onClick={()=>removeWorkout(workout.id)}>Remover treino</button></footer></article> })}</div> : <div className="workout-tier-empty"><span>◇</span><strong>Nenhum treino neste nível</strong><small>Crie um novo treino ou escolha outro selo da biblioteca.</small></div>}</>}
              </div>
            )}

            {adminTab === "teachers" && currentRole === "guild-master" && (
              <div className="teacher-section">
                <header className="teacher-management-header"><div><p className="eyebrow">PROFESSORES DA GUILDA</p><h3>{teacherView === "active" ? "Professores ativos" : "Quarentena de professores"}</h3><small>{teacherView === "active" ? "Cadastre professores e administre seus vínculos." : "Perfis sem acesso, com histórico preservado e vínculos encerrados."}</small></div><div className="teacher-header-actions"><button type="button" className="secondary" onClick={() => { setTeacherView("active"); resetTeacherDraft(); }}>NOVO</button><button type="button" className={`quarantine-view-button ${teacherView === "quarantine" ? "active" : ""}`} onClick={() => setTeacherView(teacherView === "active" ? "quarantine" : "active")}>{teacherView === "active" ? <>▣ Quarentena <b>{quarantinedTeachers.length}</b></> : <>← Voltar aos professores</>}</button></div></header>
                {duplicateTeacherLinks.length > 0 && <p role="alert" className="teacher-link-warning">Vínculos duplicados legados: {duplicateTeacherLinks.map(item=>item.name).join(", ")}. Resolva editando um dos Conselheiros. A prescrição desses praticantes está suspensa até a correção.</p>}
                {teacherView === "active" ? <div className="teacher-management"><form className="admin-form teacher-form" onSubmit={saveTeacher}>
                  <div><p className="eyebrow">PROFESSORES DA GUILDA</p><h3>{teacherDraft.id ? "Editar professor" : "Cadastrar professor"}</h3><small>Todo perfil é criado com PIN inicial 0000.</small></div>
                  <label>Nome<input ref={teacherNameRef} value={teacherDraft.name} onChange={event => setTeacherDraft({...teacherDraft,name:event.target.value})} placeholder="Nome do professor" required /></label>
                  <label>Forma de apresentação<select value={teacherDraft.presentation} onChange={event => setTeacherDraft({...teacherDraft,presentation:event.target.value})}><option>Conselheiro</option><option>Conselheira</option></select></label>
                  <TeamAvatarSelector role="counselor" title="Avatar do Conselheiro" currentPath={counselorAvatarPath(teacherDraft.avatarSrc)} onConfirm={(path)=>setTeacherDraft({...teacherDraft,avatarSrc:path})}/>

                  <div className="form-actions">{teacherDraft.id && <button type="button" className="secondary" onClick={resetTeacherDraft}>Cancelar</button>}<button className="primary" type="submit">{teacherDraft.id ? "Salvar professor" : "Cadastrar professor"}</button></div>
                </form>
                <fieldset className="teacher-links"><legend>PRATICANTES VINCULADOS <span>{teacherDraft.practitionerIds.length ? teacherDraft.practitionerIds.length + (teacherDraft.practitionerIds.length === 1 ? " SELECIONADO" : " SELECIONADOS") : "Nenhum selecionado"}</span></legend><div className="teacher-card-grid">{adminStudents.filter(item => item.active && !item.quarantined).map(item => { const selected=teacherDraft.practitionerIds.includes(item.id); const other=activeCounselorsForPractitioner(teachers,item.id).filter((owner: TeacherProfile)=>owner.id!==teacherDraft.id); return <button type="button" key={item.id} className={"teacher-mini-card " + (selected ? "selected " : "") + (other.length ? "assigned" : "")} aria-pressed={selected} onClick={() => toggleTeacherPractitioner(item.id)}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><span><strong>{item.name}</strong><small>{item.className} · nível {item.level}</small>{other.length > 0 && <em>Com {other.map((owner: TeacherProfile)=>owner.name).join(" e ")}</em>}</span><b>{selected ? "✓" : "+"}</b></button> })}</div></fieldset>
                <div className="admin-list teacher-list"><div className="list-heading"><strong>Professores cadastrados</strong><small>Quarentena encerra vínculos sem apagar registros</small></div>{activeTeachers.length ? activeTeachers.map(teacher => <article className="teacher-row" key={teacher.id}><img src={counselorAvatarPath(teacher.avatarSrc)} alt="" /><div><strong>{teacher.name}</strong><small>{teacher.presentation}</small><span>{practitionerLinkLabel(teacher.practitionerIds.length)}</span></div><div><button type="button" className="secondary" onClick={() => editTeacher(teacher)}>Editar</button> <button type="button" className="remove-button" onClick={() => requestTeacherAction(teacher.id,"quarantine")}>Quarentena</button></div></article>) : <div className="quarantine-empty"><strong>Nenhum professor ativo</strong><small>Cadastre um novo professor ou restaure um perfil da quarentena.</small></div>}</div></div> : <div className="teacher-quarantine-list">{quarantinedTeachers.length ? quarantinedTeachers.map(teacher => <article className="teacher-quarantine-card" key={teacher.id}><img src={counselorAvatarPath(teacher.avatarSrc)} alt="" /><div><small>EM QUARENTENA{teacher.quarantinedAt ? ` DESDE ${new Date(teacher.quarantinedAt).toLocaleDateString("pt-BR")}` : ""}</small><strong>{teacher.name}</strong><span>{teacher.presentation} · {practitionerLinkLabel(teacher.practitionerIds.length,true)}</span></div><footer><button type="button" className="restore-practitioner-button" onClick={() => requestTeacherAction(teacher.id,"restore")}>Restaurar</button><button type="button" className="remove-button" onClick={() => requestTeacherAction(teacher.id,"permanent")}>Excluir definitivamente</button></footer></article>) : <div className="quarantine-empty"><span>◇</span><strong>A quarentena está vazia</strong><small>Nenhum professor está aguardando decisão.</small></div>}</div>}
              </div>
            )}

            {adminTab === "practitioners" && (
              <div className="practitioner-management">
                <header className="practitioner-management-header">
                  <div><p className="eyebrow">GESTÃO DE PERFIS</p><h3>{practitionerView === "current" ? "Todos os praticantes" : "Quarentena"}</h3><small>{practitionerView === "current" ? `${currentAdminStudents.filter(({item}) => item.active).length} ativos · ${currentAdminStudents.filter(({item}) => !item.active).length} desativados` : "Perfis ocultos, com todos os dados preservados"}</small></div>
                  <div className="practitioner-header-actions">{practitionerView === "current" && canManagePractitionerRegistration(practitionerRegistrationAccess) && <button ref={practitionerModalOpener} type="button" className="primary" onClick={() => openPractitionerRegistration()}>+ Novo praticante</button>}<button type="button" className={`quarantine-view-button ${practitionerView === "quarantine" ? "active" : ""}`} onClick={() => setPractitionerView(practitionerView === "current" ? "quarantine" : "current")}>{practitionerView === "current" ? <><span aria-hidden="true">▣</span> Quarentena <b>{quarantinedAdminStudents.length}</b></> : <>← Voltar aos praticantes</>}</button></div>
                </header>
                {practitionerView === "current" ? <>
                  <div className="practitioner-search"><label htmlFor="practitioner-search-input">Buscar praticantes por nome</label><div><input id="practitioner-search-input" type="search" value={practitionerSearch} onChange={event => setPractitionerSearch(event.target.value)} placeholder="Digite um nome" />{practitionerSearch && <button type="button" className="secondary" onClick={() => setPractitionerSearch("")}>Limpar busca</button>}</div><small role="status">{practitionerSearch ? `${visibleAdminStudents.length} resultados de ${currentAdminStudents.length} perfis` : `${currentAdminStudents.length} perfis no total`}</small></div>
                  <div className="list-heading"><strong>Perfis cadastrados</strong><small>Remover envia para a quarentena</small></div>
                  {visibleAdminStudents.length ? visibleAdminStudents.map(({item,index}) => { const counselor=teachers.find(teacher=>teacher.practitionerIds.includes(item.id)); const age=practitionerAge(item.birthDate); return <article className={`management-row practitioner-detail-row ${item.active ? "" : "inactive"}`} key={item.id}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="practitioner-row-identity"><strong>{item.name}</strong><small>{item.birthDate ? `${formatCivilBirthDate(item.birthDate)} · ${age} anos` : "Nascimento: Não informada"}</small><small>{item.className} · Nível {item.level} · {(item.xpBalance || 0).toLocaleString("pt-BR")} XP · {counselor?.name || "Sem Conselheiro"}</small></div><div className="practitioner-row-meta"><span className="pin-readout"><small>PIN</small><b>{item.pin}</b></span><span className="status">{item.active ? "Ativo" : "Desativado"}</span></div><div className="practitioner-row-actions"><div className="practitioner-row-action-group"><button type="button" className="secondary" aria-label={`Editar dados de ${item.name}`} onClick={() => openPractitionerRegistration(item)}>Editar</button>{item.active && <button type="button" className="secondary" aria-label={`Editar PIN de ${item.name}`} onClick={event => openPractitionerPinDialog(item,event.currentTarget)}>Editar PIN</button>}<button type="button" className="secondary" aria-label={`${item.active ? "Desativar" : "Reativar"} ${item.name}`} onClick={() => togglePractitioner(index)}>{item.active ? "Desativar" : "Reativar"}</button></div><button type="button" className="remove-button" aria-label={`Remover praticante ${item.name}`} title="Enviar para a quarentena" onClick={() => requestPractitionerRemoval(index,"quarantine")}>Remover</button></div></article> }) : <div className="quarantine-empty"><span>◇</span><strong>{practitionerSearch ? "Nenhum praticante encontrado" : "Nenhum praticante cadastrado"}</strong>{practitionerSearch && <small>Revise o nome digitado ou limpe a busca.</small>}</div>}
                </> : <>
                  <div className="quarantine-explainer"><span aria-hidden="true">▣</span><div><strong>Área de proteção</strong><small>Os praticantes daqui não aparecem na seleção, no ranking nem nas prescrições. Restaure o perfil ou faça a exclusão definitiva.</small></div></div>
                  {quarantinedAdminStudents.length ? <div className="quarantine-list">{quarantinedAdminStudents.map(({item,index}) => { const workouts=(trainingLog[item.name] || []).length; const records=(workoutHistory[item.name] || []).length; return <article className="quarantine-card" key={`${item.name}-${index}`}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="quarantine-person"><span>EM QUARENTENA</span><strong>{item.name}</strong><small>{item.className} · Nível {item.level}</small></div><div className="quarantine-stats"><span><b>{workouts}</b> treinos</span><span><b>{(workouts*200).toLocaleString("pt-BR")}</b> XP</span><span><b>{records}</b> registros</span></div><div className="quarantine-actions"><button type="button" className="restore-practitioner-button" onClick={() => restorePractitioner(index)}>Restaurar perfil</button><button type="button" className="remove-button" aria-label={`Remover definitivamente ${item.name}`} onClick={() => requestPractitionerRemoval(index,"permanent")}>Remover definitivamente</button></div></article> })}</div> : <div className="quarantine-empty"><span>◇</span><strong>A quarentena está vazia</strong><small>Nenhum perfil está aguardando decisão.</small></div>}
                </>}
              </div>
            )}

            {adminTab === "avatars" && currentRole === "guild-master" && trainerAuthorized && can(currentRole,"avatars:view") && <AvatarLibrary />}
            {adminTab === "security" && <><DataSecurityBackup authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"data-security:export")}/>{process.env.NODE_ENV==="development"&&<DemoPractitionerControl authorized={currentRole==="guild-master"&&trainerAuthorized&&can(currentRole,"data-security:export")} workouts={workoutLibrary} exerciseCatalog={adminExercises} catalog={masterAchievementCatalog}/>}</>}
          </section>
        </div>
      )}

      {pendingTeacherAction && pendingTeacher && (
        <div className="modal-backdrop" onClick={() => { if (!teacherActionBusy) setPendingTeacherAction(null); }}>
          <section className="library-exercise-modal library-exercise-confirm teacher-action-modal" role="alertdialog" aria-modal="true" aria-labelledby="teacher-action-title" onClick={event => event.stopPropagation()}>
            <p className="eyebrow">{pendingTeacherAction.action === "quarantine" ? pendingTeacherAction.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "REVISÃO DA QUARENTENA" : pendingTeacherAction.action === "restore" ? "RESTAURAR ACESSO" : pendingTeacherAction.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "AÇÃO IRREVERSÍVEL"}</p>
            <h2 id="teacher-action-title">{pendingTeacherAction.action === "quarantine" ? pendingTeacherAction.step === "initial" ? `Enviar ${pendingTeacher.name} para a quarentena?` : `Confirmar quarentena de ${pendingTeacher.name}?` : pendingTeacherAction.action === "restore" ? `Restaurar ${pendingTeacher.name}?` : pendingTeacherAction.step === "initial" ? `Excluir ${pendingTeacher.name} definitivamente?` : `Esta ação não poderá ser desfeita`}</h2>
            <div className="teacher-action-identity"><img src={counselorAvatarPath(pendingTeacher.avatarSrc)} alt="" /><div><strong>{pendingTeacher.name}</strong><small>{pendingTeacher.presentation}</small><span>{practitionerLinkLabel(pendingTeacher.practitionerIds.length)}</span></div></div>
            <p>{pendingTeacherAction.action === "quarantine" ? pendingTeacherAction.step === "initial" ? "Este perfil perderá o acesso imediatamente e sairá do Hall, mas poderá ser restaurado depois." : "Nome, apresentação, avatar, PIN e referências históricas serão preservados. Os vínculos serão encerrados." : pendingTeacherAction.action === "restore" ? "O cartão voltará ao Hall sem praticantes vinculados. Escolha os praticantes novamente após restaurar." : pendingTeacherAction.step === "initial" ? "A exclusão permanente só pode ser concluída aqui. Os vínculos do perfil serão eliminados, mas os históricos dos praticantes permanecerão intactos." : "O perfil e seu acesso não poderão ser restaurados. Históricos, treinos, prescrições, ciclos, cargas e frequência dos praticantes serão preservados."}</p>
            {pendingTeacherAction.action === "permanent" && pendingTeacherAction.step === "final" && <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={teacherDeleteConfirmation} onChange={event => setTeacherDeleteConfirmation(event.target.value)} /></label>}
            <div className="library-exercise-actions"><button type="button" className="secondary" disabled={teacherActionBusy} onClick={() => { setPendingTeacherAction(null); setTeacherDeleteConfirmation(""); }}>Cancelar</button>{pendingTeacherAction.action === "restore" ? <button type="button" className="primary" disabled={teacherActionBusy} onClick={confirmTeacherAction}>{teacherActionBusy ? "Restaurando…" : "Confirmar restauração"}</button> : pendingTeacherAction.step === "initial" ? <button type="button" className="primary" onClick={() => setPendingTeacherAction({...pendingTeacherAction,step:"final"})}>Continuar</button> : <button type="button" className="remove-confirm-button" disabled={teacherActionBusy || (pendingTeacherAction.action === "permanent" && !matchesPermanentDeleteConfirmation(teacherDeleteConfirmation))} onClick={confirmTeacherAction}>{teacherActionBusy ? "Processando…" : pendingTeacherAction.action === "quarantine" ? "Enviar para a quarentena" : "Excluir definitivamente"}</button>}</div>
          </section>
        </div>
      )}

      {pendingPractitionerRemoval && pendingRemovalStudent && pendingRemovalTrajectory && (
        <div className="modal-backdrop practitioner-removal-backdrop" onClick={() => { if (!removingPractitioner) setPendingPractitionerRemoval(null); }}>
          <section className={`practitioner-removal-modal ${pendingPractitionerRemoval.step === "trajectory" ? "trajectory-step" : "initial-step"}`} role="alertdialog" aria-modal="true" aria-labelledby="practitioner-removal-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação de remoção" disabled={removingPractitioner} onClick={() => setPendingPractitionerRemoval(null)}>×</button>
            {pendingPractitionerRemoval.step === "initial" ? <>
              <div className={`practitioner-removal-icon ${pendingPractitionerRemoval.action === "quarantine" ? "quarantine" : ""}`} aria-hidden="true">{pendingPractitionerRemoval.action === "quarantine" ? "▣" : "!"}</div>
              <p className="eyebrow">{pendingPractitionerRemoval.action === "quarantine" ? "CONFIRMAÇÃO DE QUARENTENA" : "PRIMEIRA CONFIRMAÇÃO DEFINITIVA"}</p>
              <h2 id="practitioner-removal-title">{pendingPractitionerRemoval.action === "quarantine" ? `Enviar ${pendingRemovalStudent.name} para a quarentena?` : `Excluir ${pendingRemovalStudent.name} definitivamente?`}</h2>
              <p className="practitioner-removal-copy">{pendingPractitionerRemoval.action === "quarantine" ? <>O perfil sairá das áreas de alunos e ficará guardado em segurança. <strong>Nenhum dado será apagado.</strong></> : <>Você iniciou a exclusão permanente deste perfil. <strong>Nada será apagado nesta etapa.</strong></>}</p>
              <div className="practitioner-removal-safety"><span>◇</span><div><strong>Próximo passo: revisar a trajetória</strong><small>{pendingPractitionerRemoval.action === "quarantine" ? "Você verá o resumo antes de confirmar o envio para a quarentena." : "Você verá todos os dados antes da última confirmação definitiva."}</small></div></div>
              <div className="practitioner-removal-actions"><button type="button" className="secondary" onClick={() => setPendingPractitionerRemoval(null)}>Cancelar</button><button type="button" className="removal-review-button" onClick={reviewPractitionerRemoval}>{pendingPractitionerRemoval.action === "quarantine" ? "Sim, revisar quarentena" : "Sim, revisar exclusão"}</button></div>
            </> : <>
              <p className="eyebrow">{pendingPractitionerRemoval.action === "quarantine" ? "REVISÃO ANTES DA QUARENTENA" : "SEGUNDA E ÚLTIMA CONFIRMAÇÃO"}</p>
              <h2 id="practitioner-removal-title">Trajetória de {pendingRemovalStudent.name}</h2>
              <p className="practitioner-removal-copy">{pendingPractitionerRemoval.action === "quarantine" ? "Confira o resumo antes de ocultar o praticante e preservar sua trajetória na quarentena." : "Confira o resumo antes de apagar o praticante e toda a sua trajetória definitivamente."}</p>
              <div className="trajectory-identity"><GameAvatar className={pendingRemovalStudent.className} gender={pendingRemovalStudent.avatarGender} level={pendingRemovalStudent.level} size="small" /><div><span>{pendingRemovalStudent.quarantined ? "EM QUARENTENA" : pendingRemovalStudent.active ? "PRATICANTE ATIVO" : "PRATICANTE DESATIVADO"}</span><strong>{pendingRemovalStudent.name}</strong><small>{pendingRemovalStudent.className} · Nível {pendingRemovalStudent.level} · Avatar {avatarStageForLevel(pendingRemovalStudent.level)}/{avatarStages.length}</small>{pendingRemovalStudent.birthDate && <em>Nascimento: {new Date(`${pendingRemovalStudent.birthDate}T12:00:00`).toLocaleDateString("pt-BR")}</em>}</div></div>
              <div className="trajectory-summary-grid">
                <article><strong>{pendingRemovalTrajectory.workouts}</strong><small>treinos realizados</small></article>
                <article><strong>{pendingRemovalTrajectory.xp.toLocaleString("pt-BR")}</strong><small>XP acumulado</small></article>
                <article><strong>{pendingRemovalTrajectory.records}</strong><small>registros salvos</small></article>
                <article><strong>{pendingRemovalTrajectory.completedSessions}{pendingRemovalTrajectory.prescribedSessions ? `/${pendingRemovalTrajectory.prescribedSessions}` : ""}</strong><small>sessões do ciclo</small></article>
              </div>
              <div className="trajectory-period"><div><small>PRIMEIRO TREINO</small><strong>{pendingRemovalTrajectory.firstTraining ? new Date(`${pendingRemovalTrajectory.firstTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div><span>→</span><div><small>ÚLTIMO TREINO</small><strong>{pendingRemovalTrajectory.lastTraining ? new Date(`${pendingRemovalTrajectory.lastTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div></div>
              <div className={`practitioner-removal-warning ${pendingPractitionerRemoval.action === "quarantine" ? "quarantine-preserve" : ""}`}><span>{pendingPractitionerRemoval.action === "quarantine" ? "▣" : "!"}</span><p>{pendingPractitionerRemoval.action === "quarantine" ? <><strong>Todos os dados serão preservados.</strong> O perfil ficará oculto da seleção, do ranking e das prescrições, mas poderá ser restaurado pela Quarentena.</> : <><strong>Esta ação não poderá ser desfeita.</strong> O perfil e todos os seus dados associados serão apagados.</>}</p></div>
              {pendingPractitionerRemoval.action === "permanent" && <><label className="confirmation-word">Digite excluir para confirmar<input value={practitionerDeleteConfirmation} onChange={event=>{ setPractitionerDeleteConfirmation(event.target.value); setPractitionerRemovalError(""); }} /></label>{practitionerRemovalError && <p className="field-error" role="alert">{practitionerRemovalError}</p>}</>}
              <div className="practitioner-removal-actions"><button type="button" className="secondary" disabled={removingPractitioner} onClick={() => setPendingPractitionerRemoval({...pendingPractitionerRemoval, step:"initial"})}>Voltar</button><button type="button" className={pendingPractitionerRemoval.action === "quarantine" ? "quarantine-practitioner-final" : "remove-practitioner-final"} disabled={removingPractitioner || (pendingPractitionerRemoval.action === "permanent" && !matchesPermanentDeleteConfirmation(practitionerDeleteConfirmation))} onClick={() => void confirmPractitionerRemoval()}>{removingPractitioner ? pendingPractitionerRemoval.action === "quarantine" ? "Enviando…" : "Removendo dados…" : pendingPractitionerRemoval.action === "quarantine" ? "Enviar para a quarentena" : "Remover definitivamente"}</button></div>
            </>}
          </section>
        </div>
      )}

      {pendingWorkoutRemoval && (() => { const workout=workoutLibrary.find(item=>item.id===pendingWorkoutRemoval.workoutId); return workout ? <div className="modal-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">{pendingWorkoutRemoval.step === "initial" ? "PRIMEIRA CONFIRMAÇÃO" : "SEGUNDA CONFIRMAÇÃO"}</p><h2>{pendingWorkoutRemoval.step === "initial" ? `Remover ${workout.name}?` : "Enviar treino para a quarentena?"}</h2><p>{pendingWorkoutRemoval.step === "initial" ? "O treino ainda não será alterado. Continue para revisar o destino." : "O modelo sairá da Biblioteca ativa, mas prescrições e históricos existentes serão preservados."}</p><div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setPendingWorkoutRemoval(null)}>Cancelar</button>{pendingWorkoutRemoval.step === "initial" ? <button type="button" className="primary" onClick={() => setPendingWorkoutRemoval({...pendingWorkoutRemoval,step:"final"})}>Continuar</button> : <button type="button" className="remove-confirm-button" onClick={confirmWorkoutArchive}>Confirmar remoção</button>}</div></section></div> : null; })()}

      {pendingWorkoutPermanentDelete && (() => { const archived=workoutQuarantine.find(item=>item.workout.id===pendingWorkoutPermanentDelete); return archived ? <div className="modal-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">AÇÃO IRREVERSÍVEL</p><h2>Excluir {archived.workout.name} permanentemente?</h2><p>Somente este modelo será excluído. Prescrições e históricos existentes serão preservados.</p>{archived.essential ? <strong className="archived-model">Este treino é essencial e não pode ser excluído permanentemente.</strong> : <label className="confirmation-word">Digite excluir para confirmar<input autoFocus value={workoutDeleteConfirmation} onChange={event=>setWorkoutDeleteConfirmation(event.target.value)} /></label>}<div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => { setPendingWorkoutPermanentDelete(null); setWorkoutDeleteConfirmation(""); }}>Cancelar</button><button type="button" className="remove-confirm-button" disabled={archived.essential || !matchesPermanentDeleteConfirmation(workoutDeleteConfirmation)} onClick={confirmPermanentWorkoutDelete}>Excluir permanentemente</button></div></section></div> : null; })()}

      {previewWorkout && (
        <div className="modal-backdrop workout-preview-backdrop" onClick={() => setPreviewWorkout(null)}>
          <section className="workout-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="workout-preview-title" onClick={event => event.stopPropagation()}>
            <button ref={previewCloseRef} type="button" className="modal-close" aria-label="Fechar visualização do treino" onClick={() => setPreviewWorkout(null)}>×</button>
            <p className="eyebrow">VISUALIZAÇÃO DO TREINO</p>
            <h2 id="workout-preview-title">{previewWorkout.name}</h2>
            <small className="workout-preview-summary">{workoutTierMeta(normalizeWorkoutTier(previewWorkout.tier)).label} · {previewWorkout.blocks.length} {previewWorkout.blocks.length === 1 ? "bloco" : "blocos"}</small>
            <div className="workout-preview-blocks">{previewWorkout.blocks.map((block, blockIndex) => (
              <article key={block.id}>
                <header><span>{String(blockIndex + 1).padStart(2, "0")}</span><div><strong>{block.name}</strong><small>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</small></div></header>
                <ol>{block.exercises.map(exercise => (
                  <li key={exercise.id}>
                    <strong>{exercise.name}</strong>
                    <dl>
                      <div><dt>Prescrição</dt><dd>{formatExercisePrescription(exercise) || "Não informado"}</dd></div>
                      <div><dt>Configuração</dt><dd>{exercisePrescriptionSummary(exercise)}</dd></div>
                    </dl>
                  </li>
                ))}</ol>
              </article>
            ))}</div>
          </section>
        </div>
      )}

      {editingAdminExercise && (
        <div className="modal-backdrop library-exercise-backdrop" onClick={() => setEditingAdminExercise(null)}>
          <section className="library-exercise-modal" role="dialog" aria-modal="true" aria-labelledby="library-exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição" onClick={() => setEditingAdminExercise(null)}>×</button>
            <p className="eyebrow">BIBLIOTECA DE EXERCÍCIOS</p>
            <h2 id="library-exercise-edit-title">Editar exercício</h2>
            <p className="library-exercise-note">A alteração vale para a biblioteca e para as próximas prescrições. Treinos já registrados permanecem como foram executados.</p>
            <form className="library-exercise-form" onSubmit={saveAdminExerciseEdit}>
              <label>Nome do exercício<input autoFocus value={editingAdminExercise.name} onChange={event => setEditingAdminExercise({...editingAdminExercise,name:event.target.value})} /></label>
              <label>Lateralidade<select value={exerciseLaterality(editingAdminExercise)} onChange={e=>setEditingAdminExercise({...editingAdminExercise,laterality:e.target.value as "bilateral"|"unilateral"})}><option value="bilateral">Bilateral</option><option value="unilateral">Unilateral</option></select></label>
              <label>Tipo de medida<select value={editingAdminExercise.measureType||"repetitions"} onChange={e=>setEditingAdminExercise({...editingAdminExercise,measureType:e.target.value as ExerciseMeasureType})}><option value="repetitions">Repetições</option><option value="time">Tempo</option><option value="distance">Distância</option></select></label>
              <details className="exercise-optional-fields" key={editingAdminExercise.id}><summary>Classificação e instrução</summary><div className="exercise-classification-fields">
              {(["equipment","movementPattern","category"] as const).map(type=><label key={type}>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":"Categoria"}<select value={(editingAdminExercise as any)[`${type}Id`]||""} onChange={e=>setEditingAdminExercise({...editingAdminExercise,[`${type}Id`]:e.target.value})}><option value="">Sem classificação</option>{exerciseFilterOptions[type].filter((option:any)=>!option.archived||(editingAdminExercise as any)[`${type}Id`]===option.id).map((option:any)=><option key={option.id} value={option.id}>{option.label}{option.archived?" · ARQUIVADA":""}</option>)}</select></label>)}
              <label className="checkbox-field"><input type="checkbox" checked={editingAdminExercise.isTestData===true} onChange={e=>setEditingAdminExercise({...editingAdminExercise,isTestData:e.target.checked})} />Dado de teste</label>
              <label>Instrução <small>{String(editingAdminExercise.instruction||"").length}/{EXERCISE_INSTRUCTION_LIMIT}</small><textarea maxLength={EXERCISE_INSTRUCTION_LIMIT} value={editingAdminExercise.instruction||""} onChange={e=>setEditingAdminExercise({...editingAdminExercise,instruction:e.target.value})} /></label>
              </div></details>
              <AchievementFamilyChoice key={editingAdminExercise.id} selectedIds={editingAdminExercise.achievementFamilyIds||[]} options={exerciseFilterOptions.achievementFamily} onChange={ids=>setEditingAdminExercise({...editingAdminExercise,achievementFamilyIds:ids})} />
              <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setEditingAdminExercise(null)}>Cancelar</button><button type="submit" className="primary">Salvar alterações</button></div>
            </form>
          </section>
        </div>
      )}

      {pendingExerciseRemoval && (
        <div className="modal-backdrop library-exercise-backdrop" onClick={() => setPendingExerciseRemoval(null)}>
          <section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true" aria-labelledby="library-exercise-remove-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação" onClick={() => setPendingExerciseRemoval(null)}>×</button>
            <div className="library-confirm-icon" aria-hidden="true">!</div>
            <p className="eyebrow">CONFIRMAÇÃO NECESSÁRIA</p>
            <h2 id="library-exercise-remove-title">Enviar para a quarentena?</h2>
            <p><strong>{pendingExerciseRemoval.name}</strong> deixará de aparecer para novas montagens. ID, dados, cargas, treinos e históricos existentes serão preservados.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setPendingExerciseRemoval(null)}>Cancelar</button><button type="button" className="remove-confirm-button" onClick={confirmExerciseRemoval}>Enviar para a quarentena</button></div>
          </section>
        </div>
      )}

      {pendingExercisePermanentDelete&&<div className="modal-backdrop library-exercise-backdrop"><section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true"><p className="eyebrow">AÇÃO IRREVERSÍVEL</p><h2>Excluir exercício definitivamente?</h2><p>{exerciseReferences(pendingExercisePermanentDelete).length?`Bloqueado: este exercício é usado em ${exerciseReferences(pendingExercisePermanentDelete).join(", ")}.`:"A exclusão só é permitida quando não existe nenhuma referência. Digite excluir para confirmar."}</p>{!exerciseReferences(pendingExercisePermanentDelete).length&&<label className="confirmation-word">Confirmação<input value={exerciseDeleteConfirmation} onChange={e=>setExerciseDeleteConfirmation(e.target.value)} placeholder="excluir" /></label>}<div className="library-exercise-actions"><button type="button" className="secondary" onClick={()=>setPendingExercisePermanentDelete(null)}>Cancelar</button><button type="button" className="remove-confirm-button" disabled={exerciseReferences(pendingExercisePermanentDelete).length>0||exerciseDeleteConfirmation.trim()!=="excluir"} onClick={deleteQuarantinedExercise}>Excluir definitivamente</button></div></section></div>}
    </main>
  );
}

export default function Home() {
  const [gate,setGate]=useState<"checking"|"ready"|"blocked"|"peer-locked">("checking"),[gateMessage,setGateMessage]=useState("");
  useEffect(()=>{
    let mounted=true;sharedRestorationTabCoordinator();
    const lock=()=>{if(mounted)setGate("peer-locked");};window.addEventListener("rpg-terra:restoration-lock",lock);
    void recoverPendingRestoration({storage:window.localStorage,sessionStorage:window.sessionStorage,indexedDB:window.indexedDB}).then(result=>{if(!mounted)return;if(result.status==="blocked")setGate("blocked");else{if(result.status==="completed")setGateMessage("Restauração concluída e verificada. Será necessário entrar novamente.");if(result.status==="rolled-back"||window.location.hash==="#restoration-rolled-back"){setGateMessage("A restauração não pôde ser concluída. O estado anterior foi recuperado.");history.replaceState(null,"",location.pathname+location.search);}setGate("ready");}}).catch(()=>mounted&&setGate("blocked"));
    return()=>{mounted=false;window.removeEventListener("rpg-terra:restoration-lock",lock);};
  },[]);
  if(gate==="checking")return <main className="restoration-maintenance" role="status"><h1>RPG TERRA</h1><p>Verificando a integridade dos dados locais…</p></main>;
  if(gate==="blocked")return <main className="restoration-maintenance critical" role="alert"><h1>RPG TERRA bloqueado</h1><p>A recuperação automática não pôde ser concluída. O RPG TERRA foi bloqueado para evitar novas alterações.</p><p>Use o arquivo pré-restauração salvo para recuperação.</p></main>;
  if(gate==="peer-locked")return <main className="restoration-maintenance" role="alert"><h1>Manutenção local em andamento</h1><p>Outra aba está restaurando os dados. Feche esta aba e aguarde a conclusão.</p></main>;
  return <>{gateMessage&&<p className="restoration-gate-message" role="status">{gateMessage}</p>}<RPGTerraApplication/></>;
}
