// Normalizadores: transformam o que vem do localStorage/API (formatos antigos incluídos) no formato atual.
import { normalizeCatalogExercise } from "../app/exercise-library.mjs";
import { canonicalExerciseId, lastExecutedLoad, latestExecutedLoadFromHistory } from "../app/exercise-memory.mjs";
import { exerciseLaterality, formatExercisePrescription, prescriptionMode, prescriptionUnit } from "../app/exercise-prescription.mjs";
import { resolveHistoricalExerciseTechnicalIdentity } from "../app/workout-history-achievement-compatibility.mjs";
import { removeWorkoutSourceLoads } from "../app/workout-operations.mjs";
import { historicalWorkoutTier } from "../app/workout-tiers.mjs";
import { normalizeXpProfile } from "../app/xp-progression.mjs";
import type { AdminExercise, CycleCompletion, CyclePlan, ExerciseLoadHistory, WorkoutHistory, WorkoutHistoryBlock, WorkoutHistoryEntry, WorkoutLetter, WorkoutTemplate, WorkoutTier } from "../types";
import { defaultAdminExercises, defaultPractitionerProfiles, defaultSequenceIds, defaultWorkoutLibrary } from "./seed-data";
import type { AdminStudent } from "./types";
import { localIsoDate, normalizeIdentityForId, sequenceLabel, workoutLetters } from "./utils";

export function normalizePractitionerProfiles(value: unknown): AdminStudent[] {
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

export function normalizeAdminExercises(value: unknown): AdminExercise[] {
  if (!Array.isArray(value)) return defaultAdminExercises;
  return value.map((item, index) => ({ ...normalizeCatalogExercise(item,index), category:String(item?.category||"Força"), movementPattern:item?.movementPattern||"", prescription:String(item?.prescription||"") })) as AdminExercise[];
}

export function normalizeCyclePlan(plan?: Partial<CyclePlan>): CyclePlan {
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

export function snapshotWorkoutBlocks(workout: WorkoutTemplate, practitionerId: string, loadHistory: ExerciseLoadHistory, completedHistory: WorkoutHistoryEntry[] = [], pendingLoads: Record<string, string> = {}, exerciseCatalog: AdminExercise[] = []): WorkoutHistoryBlock[] {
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

export function normalizeWorkoutHistory(raw: unknown, library: WorkoutTemplate[], loadHistory: ExerciseLoadHistory): WorkoutHistory {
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

export function flattenWorkoutHistory(history: WorkoutHistory) {
  return Object.values(history).flat();
}

export function mergeWorkoutHistory(primary: WorkoutHistory, secondary: WorkoutHistory) {
  const entries = [...flattenWorkoutHistory(primary), ...flattenWorkoutHistory(secondary)];
  const unique = Array.from(new Map(entries.map((entry) => [entry.id, entry])).values());
  return normalizeWorkoutHistory(unique, defaultWorkoutLibrary, {});
}
