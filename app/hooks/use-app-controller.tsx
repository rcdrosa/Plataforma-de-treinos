"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */
// Estado e comportamento do app inteiro (movidos sem alteração, na mesma ordem, de RPGTerraApplication).
// As telas recebem o resultado deste hook (AppController) e só desenham.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { COUNSELOR_AVATARS, MASTER_PROFILE_STORAGE_KEY, masterAvatarPath, normalizeMasterProfile } from "../team-avatar-catalog.mjs";
import { buildPractitionerDashboard } from "../practitioner-dashboard.mjs";
import { MASTER_CONSULTATION_GRANT, MASTER_CONSULTATION_READY, authorizeMasterConsultation, consultationRequest } from "../master-calendar-consultation.mjs";
import { seasonAvatarStageForLevel } from "../avatar-progression.mjs";
import { INITIAL_PROFILE_PIN, isProfilePinValid, migrateDemoProfilePins } from "../profile-pin.mjs";
import { replaceExerciseLoadNumber, validateExerciseLoadNumber } from "../exercise-load.mjs";
import { exerciseLaterality, formatExercisePrescription, normalizeStructuredPrescription, prescriptionFieldsFromCatalog, prescriptionMode, prescriptionUnit, validateExercisePrescription } from "../exercise-prescription.mjs";
import { canonicalExerciseId, commitExecutedLoads, lastExecutedLoad, latestExecutedLoadFromHistory, mergeHistoricalExecutedLoads, migrateLegacyExerciseLoads, practitionerMemoryId, recordExecutedLoad, stageExecutedLoad } from "../exercise-memory.mjs";
import { filterHallProfiles, guildMasterProfile, profileRole, sortHallProfiles } from "../hall-profiles.mjs";
import { assistedAccessContext, clearAssistedAttempts, isAssistedAccessActive, numericPin, readAssistedAttemptState, recordAssistedFailure } from "../assisted-profile-access.mjs";
import { canManagePractitionerRegistration, civilToday, comparePractitionerProfiles, filterPractitionerEntries, practitionerRegistrationDraft, preparePractitionerPinChange, preparePractitionerRegistration, preparePractitionerRegistrationEdit, sortPractitionerProfiles } from "../practitioner-registration.mjs";
import { can, safeTrainerTab } from "../access-control.mjs";
import { practitionerMonthlyRanking } from "../monthly-frequency.mjs";
import { createPrescriptionSubstitution, substitutionsForPrescription } from "../prescription-customization.mjs";
import { EXERCISE_NOTES_STORAGE_KEY, exerciseNoteFor, exerciseNoteKey, normalizeExerciseNotes, saveExerciseNote } from "../exercise-notes.mjs";
import { normalizeWorkoutTier } from "../workout-tiers.mjs";
import { seedTestCyclePlans, seedTestProfiles, seedTestWorkouts } from "../test-scenarios.mjs";
import { INITIAL_ACHIEVEMENT_CATALOG } from "../achievement-catalog.mjs";
import { persistAchievementCatalogChange, prepareAchievementCatalogChange, readAchievementCatalogForLibrary } from "../achievement-library.mjs";
import { hydrateTestAchievementPersistence, isAuthorizedTestAchievementProfile, processTestAchievementCompletion } from "../test-achievement-persistence.mjs";
import { isEligibleAchievementProfile, isEligibleRealAchievementProfile } from "../achievement-profile-access.mjs";
import { hydrateRealAchievementPersistence, processRealAchievementCompletion, readRealAchievementActivation } from "../real-achievement-persistence.mjs";
import { buildPractitionerAchievementGallery } from "../achievement-gallery.mjs";
import type { AchievementGalleryModel } from "../../components/achievements/PractitionerAchievementGallery";
import { buildPractitionerAchievementShowcase } from "../achievement-showcase.mjs";
import type { AchievementShowcaseModel } from "../../components/achievements/PractitionerEarnedEmblems";
import { SPECIAL_ACHIEVEMENT_GRANTS_CHANGED_EVENT, createSpecialAchievementGrantRepository } from "../special-achievement-grants.mjs";
import { ACHIEVEMENT_NOTIFICATIONS_CHANGED_EVENT, absorbAchievementNotificationBaseline, acknowledgeAchievementNotifications, buildAchievementNotificationQueue, buildWorkoutAchievementCelebration, initializeAchievementNotificationBaseline, readAchievementNotificationBaseline, readAutomaticAchievementInventory, reconcileAchievementNotifications } from "../achievement-notifications.mjs";
import type { AchievementNotificationView } from "../../components/achievements/AchievementNotificationDialog";
import { XP_REWARDS, xpProgressView } from "../xp-progression.mjs";
import { absorbXpRewardBaseline, automaticAchievementXpRewardId, initializeXpRewardBaseline, reconcileXpRewards, reconcileXpRewardsFromBaseline, specialAchievementXpRewardId } from "../xp-rewards.mjs";
import { editWorkoutInCurrentTab, openWorkoutCreator, readWorkoutCreatorRoute, trainerReturnRoute } from "../workout-creator-route.mjs";
import { buildPrescriptionConfirmation } from "../prescription-confirmation.mjs";
import { prescriptionPickerGroups } from "../prescription-picker.mjs";
import { prescriptionDraftChanged, prescriptionNeedsExitWarning } from "../prescription-draft-guard.mjs";
import { workoutBlockCompletion } from "../partial-workout-completion.mjs";
import { executionLoadSubmissionAllowed, previousExecutionLoads } from "../practitioner-experience-clarity.mjs";
import { canChooseOwnWorkout, prepareFreeWorkoutSelection, projectCycleChronology, workoutLetterForId, workoutPrescriptionSignature } from "../free-workout-selection.mjs";
import { closeDialogAndRestoreFocus } from "../modal-interactions.mjs";
import { EXERCISE_CATALOG_KEY, EXERCISE_FILTER_OPTIONS_KEY, EXERCISE_QUARANTINE_KEY, commitExerciseCatalogTransfer, duplicateCatalogExercise, exerciseReferenceLocations, filterCatalogExercises, hydrateAndSeedExerciseCatalog, initialExerciseFilterOptions, legacyExerciseDuplicateGroups, mutateFilterOption, normalizeExerciseFilterOptions, permanentlyDeleteExercise, quarantineExercise, restoreExercise, validateCatalogExercise } from "../exercise-library.mjs";
import { TEACHERS_STORAGE_KEY, activeCounselorsForPractitioner, addTeacherProfile, authorizedPractitionersForSession, canAccessPractitioner, clearAccessSession, completedCyclesForPractitioners, createTeacherProfile, initialTeacherProfiles, normalizeTeacherProfiles, permanentlyDeleteTeacher, prescriptionPractitioners, quarantineTeacher, readAccessSession, resolveAdministrativeAuthPhase, restoreTeacher, shouldMountAdministrativePanel, updateTeacherProfile, workoutIsPrescribedForPractitioners, writeAccessSession } from "../teacher-profiles.mjs";
import { removeLegacyMenstrualData } from "../privacy-migrations.mjs";
import { removeLegacyAchievements } from "../legacy-achievements-cleanup.mjs";
import { WORKOUT_ARCHIVE_SNAPSHOTS_KEY, WORKOUT_QUARANTINE_KEY, archiveWorkout, commitWorkoutCompletion, createWorkoutCompletion, duplicateWorkoutTemplate, matchesPermanentDeleteConfirmation, permanentlyDeleteWorkout, persistWorkoutLibrary, recoverPendingLibraryMutation, recoverPendingWorkoutCompletion, removeWorkoutSourceLoads, restoreWorkout, saveWorkoutToStorage, snapshotPrescriptionWorkouts, sortWorkoutsForDisplay } from "../workout-operations.mjs";
import type { AdminExercise, CycleCompletion, CyclePlan, CyclePlans, ExerciseEditState, ExerciseLoadHistory, ExerciseSubstitution, ExerciseSubstitutions, PractitionerRemovalState, QuarantinedWorkout, Screen, TrainingLog, TrainingSyncMessage, WorkoutBlock, WorkoutExercise, WorkoutHistory, WorkoutHistoryEntry, WorkoutTemplate, WorkoutTier } from "../../types";
import { flattenWorkoutHistory, mergeWorkoutHistory, normalizeAdminExercises, normalizeCyclePlan, normalizePractitionerProfiles, normalizeWorkoutHistory, snapshotWorkoutBlocks } from "../../lib/normalizers";
import { emitStoredState, notifyTrainingSync, persistWorkoutHistory, readStoredJson, trainingSyncChannelName, useStoredJsonState } from "../../lib/storage";
import { blankAdminExercise, blankWorkout, defaultAdminExercises, defaultPinMigrationKey, defaultPractitionerProfiles, defaultSequenceIds, defaultWorkoutLibrary, demoActivityMigrationKey, demoCycleMigrationKey, demoPractitionerMigrationKey, demoSequenceLengths, demoSequenceMigrationKey, students } from "../../lib/seed-data";
import type { AdminStudent, ExerciseFilterOption, ExerciseFilterOptions, ExerciseFilterType, HallProfile, QuarantinedExercise, RankedPractitioner, StoredStateUpdate, TeacherProfile } from "../../lib/types";
import { applyExerciseSubstitutions, createId, getLocationSearch, localIsoDate, normalizeExerciseSearch, resolveStateUpdate, sequenceLabel, subscribeLocation, workoutLetters } from "../../lib/utils";

export function useAppController() {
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
  const historyDeleteTriggerRef = useRef<HTMLButtonElement | null>(null);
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
      window.requestAnimationFrame(() => document.getElementById("workout-history-title")?.focus());
    } catch {
      setHistoryNotice("Não foi possível excluir agora. O registro continua preservado.");
    } finally {
      setHistoryDeleteBusy(false);
    }
  }

  function closeHistoryDeleteModal() {
    if (historyDeleteBusy) return;
    setPendingHistoryDelete(null);
    setHistoryDeleteConfirmation("");
    window.requestAnimationFrame(() => historyDeleteTriggerRef.current?.focus());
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
  return {
    abandonWorkout,
    accessibleAdminStudents,
    achievementGalleryModel,
    achievementGalleryProfile,
    achievementGalleryVisible,
    achievementNotificationBusy,
    achievementNotificationItems,
    achievementShowcaseModel,
    activeTeachers,
    addExercise,
    addExerciseToBlock,
    addStudent,
    addWorkoutBlock,
    adminExercises,
    adminStudents,
    adminTab,
    administrativeAuthPhase,
    advanceWorkoutCompletion,
    allWorkoutHistory,
    assistedAccessActive,
    assistedAccessInvalid,
    assistedTargetProfile,
    blockCompletion,
    canSelectProjectedWorkout,
    changeMasterAchievementCatalog,
    changeMasterPin,
    changeTrainerTab,
    chooseProjectedWorkout,
    chooseStudent,
    clearPrescriptionSequence,
    closeExerciseNote,
    closeHistoryDeleteModal,
    closePractitionerPinDialog,
    closePractitionerRegistration,
    closePrescriptionConfirmation,
    closeTrainerArea,
    closeWorkoutBuilder,
    completeWorkout,
    completedBlocks,
    completedCyclePlans,
    completedWorkoutSessions,
    completionAchievementItems,
    completionNotice,
    completionPhase,
    confirmAchievementNotifications,
    confirmCyclePrescription,
    confirmExerciseRemoval,
    confirmExerciseReplacement,
    confirmPermanentWorkoutDelete,
    confirmPractitionerRemoval,
    confirmTeacherAction,
    confirmWorkoutAchievementCelebration,
    confirmWorkoutArchive,
    currentAdminStudents,
    currentBlocks,
    currentPrescriptionPlan,
    currentRole,
    currentWorkout,
    currentWorkoutArchived,
    currentWorkoutChanges,
    currentWorkoutSession,
    currentWorkoutTier,
    cyclePlans,
    cyclePrescription,
    cycleProjection,
    deferAchievementNotifications,
    deleteExerciseNote,
    deleteQuarantinedExercise,
    deleteWorkoutHistoryEntry,
    doneBlocks,
    duplicateAdminExercise,
    duplicateTeacherLinks,
    duplicateWorkout,
    duplicatingWorkoutName,
    editTeacher,
    editingAdminExercise,
    editingExerciseNotes,
    editingLoad,
    enterAssistedMode,
    enterDigit,
    exerciseDeleteConfirmation,
    exerciseEdit,
    exerciseFilterOptions,
    exerciseFilters,
    exerciseFormResetKey,
    exerciseLibraryNotice,
    exerciseLibraryView,
    exerciseMasterPin,
    exerciseMasterPinError,
    exerciseNoteDrafts,
    exerciseNotes,
    exerciseQuarantine,
    exerciseReferences,
    exerciseSearch,
    exerciseSortMode,
    exitSession,
    filteredPickerWorkouts,
    finishClosingWorkoutBuilder,
    focusPrescriptionStudent,
    hadCoffee,
    hadTea,
    hallSearch,
    handlePractitionerPinDialogKeyDown,
    highlightedHistoryId,
    historyDeleteBusy,
    historyDeleteConfirmation,
    historyDeleteStep,
    historyDeleteTriggerRef,
    historyNotice,
    historyStorage,
    isPractitionerTab,
    lastCompletedWorkout,
    lastXpReward,
    leavePinScreen,
    legacyExerciseDuplicates,
    levelXpTarget,
    loadDraft,
    loadEditButtons,
    loadHistoryForExercise,
    manageExerciseFilter,
    markPrescriptionEdited,
    masterAchievementCatalog,
    masterConsultation,
    masterPin,
    masterPinMessage,
    masterPinSubmitting,
    masterProfile,
    mountAdministrativePanel,
    movePrescriptionWorkout,
    newExercise,
    nextWorkoutLetter,
    noteKeyFor,
    openCompletedWorkoutRecord,
    openExerciseAdminTab,
    openExerciseEditor,
    openExerciseNote,
    openPractitionerPinDialog,
    openPractitionerRegistration,
    openTrackedWorkoutRecord,
    openWorkoutAdminTab,
    openWorkoutBuilder,
    pendingExercisePermanentDelete,
    pendingExerciseRemoval,
    pendingHistoryEntry,
    pendingPractitionerRemoval,
    pendingPrescriptionConfirmation,
    pendingRemovalStudent,
    pendingRemovalTrajectory,
    pendingTeacher,
    pendingTeacherAction,
    pendingWorkoutPermanentDelete,
    pendingWorkoutRemoval,
    persistExerciseNote,
    pin,
    pinDraft,
    pinEditDialog,
    pinEditErrors,
    pinEditFirstInput,
    pinEditingPractitioner,
    pinError,
    pinSubmitting,
    practitionerDeleteConfirmation,
    practitionerDraft,
    practitionerFormErrors,
    practitionerModalOpener,
    practitionerNameInput,
    practitionerRegistrationAccess,
    practitionerRemovalError,
    practitionerSaving,
    practitionerSearch,
    practitionerView,
    preferredExerciseLoad,
    prescribeCycles,
    prescriptionCancelRef,
    prescriptionConfirmationBusy,
    prescriptionConfirmationError,
    prescriptionNotice,
    prescriptionSearch,
    prescriptionSearchRef,
    prescriptionStudents,
    prescriptionSubmitRef,
    prescriptionTier,
    previewCloseRef,
    previewWorkout,
    profileCompletedCyclePlans,
    profileTab,
    progress,
    quarantinedAdminStudents,
    quarantinedTeachers,
    ranking,
    recentWorkouts,
    relevantPrescriptionConflicts,
    removeBlockExercise,
    removeWorkout,
    removeWorkoutBlock,
    removingPractitioner,
    requestPractitionerRemoval,
    requestTeacherAction,
    resetExerciseListView,
    resetTeacherDraft,
    restoreAdminExercise,
    restorePractitioner,
    restoreQuarantinedWorkout,
    reviewPractitionerRemoval,
    route,
    routedAdministrativeProfile,
    routedPractitionerProfile,
    saveAdminExerciseEdit,
    saveExerciseLoad,
    saveGrimoireWorkout,
    savePractitionerPin,
    saveTeacher,
    savingWorkout,
    screen,
    selectExerciseReplacement,
    selectPrescriptionStudent,
    selectedPickerWorkouts,
    setCyclePrescription,
    setDoneBlocks,
    setEditingAdminExercise,
    setEditingLoad,
    setExerciseDeleteConfirmation,
    setExerciseEdit,
    setExerciseLibraryView,
    setExerciseMasterPin,
    setExerciseMasterPinError,
    setExerciseNoteDrafts,
    setExerciseSearch,
    setExerciseSortMode,
    setHadCoffee,
    setHadTea,
    setHallSearch,
    setHighlightedHistoryId,
    setHistoryDeleteConfirmation,
    setHistoryDeleteStep,
    setHistoryNotice,
    setLoadDraft,
    setMasterVisual,
    setNewExercise,
    setPendingExercisePermanentDelete,
    setPendingExerciseRemoval,
    setPendingHistoryDelete,
    setPendingPractitionerRemoval,
    setPendingTeacherAction,
    setPendingWorkoutPermanentDelete,
    setPendingWorkoutRemoval,
    setPin,
    setPinDraft,
    setPinEditErrors,
    setPinError,
    setPractitionerDeleteConfirmation,
    setPractitionerDraft,
    setPractitionerRemovalError,
    setPractitionerSearch,
    setPractitionerView,
    setPrescriptionSearch,
    setPrescriptionTier,
    setPreviewWorkout,
    setProfileTab,
    setShowWorkoutCompletionConfirmation,
    setTeacherDeleteConfirmation,
    setTeacherDraft,
    setTeacherView,
    setTeachers,
    setWorkoutCreatorExitConfirmation,
    setWorkoutDeleteConfirmation,
    setWorkoutDraft,
    setWorkoutDraftInitial,
    setWorkoutQuarantineView,
    setWorkoutTierFilter,
    showNewPractitioner,
    showWorkoutCompletionConfirmation,
    sortedActiveStudents,
    specialAchievementProfiles,
    student,
    studentAvatarStage,
    studentCycle,
    studentMemoryId,
    studentSequence,
    studentWorkoutCount,
    studentWorkoutHistory,
    submitProfilePin,
    teacherActionBusy,
    teacherDeleteConfirmation,
    teacherDraft,
    teacherNameRef,
    teacherView,
    teachers,
    toggleExerciseFilter,
    togglePractitioner,
    togglePrescriptionWorkout,
    toggleTeacherPractitioner,
    totalCycleWorkouts,
    totalWorkouts,
    totalXp,
    trackingDashboards,
    trainerAuthorized,
    trainerStandalone,
    trainingLog,
    updateBlockExercise,
    updateExerciseEditName,
    updateWorkoutBlock,
    verifyExerciseMasterPin,
    visibleAdminExercises,
    visibleAdminStudents,
    visibleWorkoutLibrary,
    workoutArchiveSnapshots,
    workoutBuilderVisible,
    workoutCompletionSubmitting,
    workoutCreatorExitConfirmation,
    workoutCreatorStandalone,
    workoutDeleteConfirmation,
    workoutDraft,
    workoutEditLoading,
    workoutHistory,
    workoutInUse,
    workoutLibrary,
    workoutLibraryNotice,
    workoutQuarantine,
    workoutQuarantineView,
    workoutSaveAttempted,
    workoutSaveNotice,
    workoutTierFilter,
    xpProgress,
    xpView,
  };
}

export type AppController = ReturnType<typeof useAppController>;
