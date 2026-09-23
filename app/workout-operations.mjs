import { completedWorkoutBlocks, workoutBlockCompletion } from "./partial-workout-completion.mjs";
import {
  clearCompletedFreeWorkoutSelection,
  recommendedWorkoutId,
  selectedOrRecommendedWorkoutId,
  workoutLetterForId,
  workoutPrescriptionSignature,
} from "./free-workout-selection.mjs";

export const WORKOUT_LIBRARY_KEY = "rpg-terra-workout-library";
export const WORKOUT_QUARANTINE_KEY = "rpg-terra-workout-quarantine-v1";
export const WORKOUT_ARCHIVE_SNAPSHOTS_KEY = "rpg-terra-workout-archive-snapshots-v1";
export const PENDING_LIBRARY_MUTATION_KEY = "rpg-terra-pending-workout-library-mutation-v1";
export const TRAINING_LOG_KEY = "rpg-terra-training-log";
export const WORKOUT_HISTORY_KEY = "rpg-terra-workout-history";
export const CYCLE_PLANS_KEY = "rpg-terra-cycle-plans";
export const PENDING_COMPLETION_KEY = "rpg-terra-pending-workout-completion-v1";
export const EXERCISE_LOADS_KEY = "rpg-terra-exercise-loads";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

const sourceLoadKeys = new Set([
  "defaultload",
  "load",
  "weight",
  "peso",
  "carga",
  "prescribedload",
  "prescribedweight",
  "sourceload",
]);

export function removeWorkoutSourceLoads(workout) {
  const normalized = clone(workout);
  normalized.blocks = (normalized.blocks || []).map(block => ({
    ...block,
    exercises: (block.exercises || []).map(exercise => Object.fromEntries(
      Object.entries(exercise).filter(([key]) => !sourceLoadKeys.has(key.toLowerCase()))
    )),
  }));
  return normalized;
}

export function duplicateWorkoutTemplate(library, sourceId, makeId) {
  const storedSource = library.find(workout => workout.id === sourceId);
  if (!storedSource) return null;
  const source = removeWorkoutSourceLoads(storedSource);
  const copy = {
    ...clone(source),
    id: makeId("workout"),
    name: `${source.name} — Cópia`,
    blocks: source.blocks.map(block => ({
      ...clone(block),
      id: makeId("block"),
      exercises: block.exercises.map(exercise => ({ ...clone(exercise), id: makeId("exercise") })),
    })),
  };
  return { copy, library: [...library.map(removeWorkoutSourceLoads), copy] };
}

export function persistWorkoutLibrary(storage, library) {
  const serialized = JSON.stringify(library.map(removeWorkoutSourceLoads));
  storage.setItem(WORKOUT_LIBRARY_KEY, serialized);
  if (storage.getItem(WORKOUT_LIBRARY_KEY) !== serialized) {
    throw new Error("workout-library-persistence-not-confirmed");
  }
}

export function matchesPermanentDeleteConfirmation(value) {
  return String(value).trim() === "excluir";
}

export function normalizeUniversalWorkout(workout, makeId, preserveLegacy = false) {
  const universal = removeWorkoutSourceLoads(workout);
  if (!preserveLegacy) {
    delete universal.assignmentType;
    delete universal.target;
  }
  return {
    ...universal,
    id: universal.id || makeId("workout"),
    name: String(universal.name || "").trim(),
    blocks: universal.blocks.map(block => ({
      ...block,
      id: block.id || makeId("block"),
      name: String(block.name || "").trim(),
      rounds: Math.max(1, Number(block.rounds) || 1),
      exercises: block.exercises.map(exercise => ({
        ...exercise,
        id: exercise.id || makeId("exercise"),
        name: String(exercise.name || "").trim(),
        repetitions: String(exercise.repetitions || "").trim(),
      })),
    })),
  };
}

export function saveWorkoutToLibrary(library, draft, makeId) {
  const normalizedLibrary = library.map(removeWorkoutSourceLoads);
  const existingIndex = normalizedLibrary.findIndex(item => item.id === draft.id);
  const workout = normalizeUniversalWorkout(draft, makeId, existingIndex >= 0);
  return {
    workout,
    library: existingIndex >= 0
      ? normalizedLibrary.map(item => item.id === workout.id ? workout : item)
      : [...normalizedLibrary, workout],
  };
}

export function saveWorkoutToStorage(storage, draft, makeId, fallbackLibrary = []) {
  const raw = storage.getItem(WORKOUT_LIBRARY_KEY);
  let library = fallbackLibrary;
  if (raw) {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("invalid-workout-library");
    library = parsed;
  }
  if (draft.id && !library.some(item => item.id === draft.id)) {
    throw new Error("archived-or-missing-workout");
  }
  const result = saveWorkoutToLibrary(library, draft, makeId);
  persistWorkoutLibrary(storage, result.library);
  const persisted = JSON.parse(storage.getItem(WORKOUT_LIBRARY_KEY) || "null");
  const persistedWorkout = Array.isArray(persisted)
    ? persisted.find(item => item.id === result.workout.id)
    : null;
  if (!persistedWorkout || JSON.stringify(persistedWorkout) !== JSON.stringify(result.workout)) {
    throw new Error("workout-update-not-confirmed");
  }
  return { ...result, library: persisted, workout: persistedWorkout };
}

const workoutNameCollator = new Intl.Collator("pt-BR", { sensitivity: "base", usage: "sort" });

export function sortWorkoutsForDisplay(library) {
  return [...library].sort((a, b) =>
    workoutNameCollator.compare(String(a.name || ""), String(b.name || ""))
    || String(a.id || "").localeCompare(String(b.id || ""), "pt-BR")
  );
}

export function snapshotPrescriptionWorkouts(library, workoutIds) {
  return Object.fromEntries(workoutIds.map(id => {
    const workout = library.find(item => item.id === id);
    return workout ? [id, removeWorkoutSourceLoads(workout)] : null;
  }).filter(Boolean));
}

function readArchiveSnapshots(storage) {
  const raw = storage.getItem(WORKOUT_ARCHIVE_SNAPSHOTS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function commitLibraryMutation(storage, library, quarantine, snapshots = readArchiveSnapshots(storage)) {
  const journal = { library, quarantine, snapshots };
  storage.setItem(PENDING_LIBRARY_MUTATION_KEY, JSON.stringify(journal));
  storage.setItem(WORKOUT_LIBRARY_KEY, JSON.stringify(library));
  storage.setItem(WORKOUT_QUARANTINE_KEY, JSON.stringify(quarantine));
  storage.setItem(WORKOUT_ARCHIVE_SNAPSHOTS_KEY, JSON.stringify(snapshots));
  storage.removeItem(PENDING_LIBRARY_MUTATION_KEY);
}

export function recoverPendingLibraryMutation(storage) {
  const raw = storage.getItem(PENDING_LIBRARY_MUTATION_KEY);
  if (!raw) return false;
  const journal = JSON.parse(raw);
  storage.setItem(WORKOUT_LIBRARY_KEY, JSON.stringify(journal.library));
  storage.setItem(WORKOUT_QUARANTINE_KEY, JSON.stringify(journal.quarantine));
  storage.setItem(WORKOUT_ARCHIVE_SNAPSHOTS_KEY, JSON.stringify(journal.snapshots || {}));
  storage.removeItem(PENDING_LIBRARY_MUTATION_KEY);
  return true;
}

export function archiveWorkout(storage, library, quarantine, workoutId, essentialIds, archivedAt) {
  const storedWorkout = library.find(item => item.id === workoutId);
  if (!storedWorkout) return { applied: false, reason: "not-found", library, quarantine };
  const workout = removeWorkoutSourceLoads(storedWorkout);
  if (quarantine.some(item => item.workout.id === workoutId)) return { applied: false, reason: "already-archived", library, quarantine };
  const result = {
    applied: true,
    library: library.filter(item => item.id !== workoutId).map(removeWorkoutSourceLoads),
    quarantine: [...quarantine, { workout: clone(workout), archivedAt, essential: essentialIds.includes(workoutId) }],
    snapshots: { ...readArchiveSnapshots(storage), [workoutId]: clone(workout) },
  };
  commitLibraryMutation(storage, result.library, result.quarantine, result.snapshots);
  return result;
}

export function restoreWorkout(storage, library, quarantine, workoutId) {
  const archived = quarantine.find(item => item.workout.id === workoutId);
  if (!archived) return { applied: false, reason: "not-found", library, quarantine };
  if (library.some(item => item.id === workoutId)) return { applied: false, reason: "id-conflict", library, quarantine };
  const result = {
    applied: true,
    library: [...library.map(removeWorkoutSourceLoads), removeWorkoutSourceLoads(archived.workout)],
    quarantine: quarantine.filter(item => item.workout.id !== workoutId),
    snapshots: readArchiveSnapshots(storage),
  };
  commitLibraryMutation(storage, result.library, result.quarantine, result.snapshots);
  return result;
}

export function permanentlyDeleteWorkout(storage, library, quarantine, workoutId, confirmation) {
  const archived = quarantine.find(item => item.workout.id === workoutId);
  if (!archived) return { applied: false, reason: "not-found", library, quarantine };
  if (archived.essential) return { applied: false, reason: "essential", library, quarantine };
  if (!matchesPermanentDeleteConfirmation(confirmation)) return { applied: false, reason: "confirmation", library, quarantine };
  const result = {
    applied: true,
    library,
    quarantine: quarantine.filter(item => item.workout.id !== workoutId),
    snapshots: readArchiveSnapshots(storage),
  };
  commitLibraryMutation(storage, result.library, result.quarantine, result.snapshots);
  return result;
}

export function completionExecutionId(studentName, plan, workoutId, executionId) {
  const student = studentName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const prescription = plan.updatedAt || plan.assignedAt;
  if (typeof executionId === "string" && executionId.trim()) return `completion-${student}-${encodeURIComponent(prescription)}-${workoutId}-${encodeURIComponent(executionId.trim())}`;
  return `completion-${student}-${encodeURIComponent(prescription)}-${plan.completed.length}-${workoutId}`;
}

export function createWorkoutCompletion({
  studentName,
  workout,
  workoutTier,
  plan,
  letter,
  sequence,
  date,
  completedAt,
  blocks,
  trainingLog,
  workoutHistory,
  cyclePlans,
  executionId,
  practitionerId,
  allowCompletedCycleRepeat = false,
  prescriptionSignature,
  expectedCompletedCount,
  hadCoffee = false,
  hadTea = false,
  completedBlockIds,
}) {
  const id = completionExecutionId(studentName, plan, workout.id, executionId);
  const existingEntries = workoutHistory[studentName] || [];
  if (existingEntries.some(entry => entry.id === id)) {
    return { applied: false, id, trainingLog, workoutHistory, cyclePlans };
  }
  if (plan.completed.length >= plan.totalCycles * plan.workoutIds.length && allowCompletedCycleRepeat !== true) {
    return { applied: false, id, reason: "cycle-complete", trainingLog, workoutHistory, cyclePlans };
  }
  if (Number.isInteger(expectedCompletedCount) && expectedCompletedCount !== plan.completed.length) {
    return { applied: false, id, reason: "stale-workout", trainingLog, workoutHistory, cyclePlans };
  }
  if (!plan.workoutIds.includes(workout.id)) {
    return { applied: false, id, reason: "workout-not-prescribed", trainingLog, workoutHistory, cyclePlans };
  }
  if (prescriptionSignature && workoutPrescriptionSignature(practitionerId, plan) !== prescriptionSignature) {
    return { applied: false, id, reason: "stale-workout", trainingLog, workoutHistory, cyclePlans };
  }
  const expectedWorkoutId = practitionerId
    ? selectedOrRecommendedWorkoutId({ id: practitionerId }, plan)
    : recommendedWorkoutId(plan);
  if (expectedWorkoutId !== workout.id) {
    return { applied: false, id, reason: "stale-workout", trainingLog, workoutHistory, cyclePlans };
  }
  const actualLetter = workoutLetterForId(plan, workout.id);
  const blockCompletion = workoutBlockCompletion(workout.blocks || [], Array.isArray(completedBlockIds) ? completedBlockIds : (workout.blocks || []).map(block => block.id));
  if (Array.isArray(completedBlockIds) && blockCompletion.completedBlockIds.length === 0) {
    return { applied: false, id, reason: "no-completed-blocks", trainingLog, workoutHistory, cyclePlans };
  }
  const recordedBlocks = completedWorkoutBlocks(blocks, blockCompletion.completedBlockIds);
  const entry = {
    id,
    executionId:typeof executionId === "string" && executionId.trim() ? executionId.trim() : undefined,
    studentId: practitionerId || studentName,
    studentName,
    date,
    completedAt,
    workoutId: workout.id,
    workoutName: workout.name,
    workoutTier,
    letter: actualLetter === "?" ? letter : actualLetter,
    sequence,
    cycleNumber: Math.floor(plan.completed.length / Math.max(1, plan.workoutIds.length)) + 1,
    cyclePosition: plan.completed.length,
    prescriptionAssignedAt: plan.assignedAt,
    xpGranted: 900,
    hadCoffee: hadCoffee === true,
    hadTea: hadTea === true,
    ...(blockCompletion.kind === "partial" ? { completionStatus: "partial", totalBlockCount: blockCompletion.totalBlockCount, completedBlockIds: blockCompletion.completedBlockIds, incompleteBlockIds: blockCompletion.incompleteBlockIds, incompleteBlocks: blockCompletion.incompleteBlocks.map(block => ({ id:block.id, name:block.name })) } : {}),
    blocks: clone(recordedBlocks),
  };
  const completion = {
    workout: actualLetter === "?" ? letter : actualLetter,
    workoutId: workout.id,
    workoutName: workout.name,
    date,
    historyEntryId: id,
  };
  const selectionClearedPlan = practitionerId
    ? clearCompletedFreeWorkoutSelection({ id: practitionerId }, plan, workout.id)
    : plan;
  const nextPlan = { ...selectionClearedPlan, completed: [...plan.completed, completion] };
  return {
    applied: true,
    id,
    entry,
    trainingLog: { ...trainingLog, [studentName]: [...(trainingLog[studentName] || []), date] },
    workoutHistory: { ...workoutHistory, [studentName]: [...existingEntries, entry] },
    cyclePlans: { ...cyclePlans, [studentName]: nextPlan },
  };
}

export function commitWorkoutCompletion(storage, result, exerciseLoads) {
  if (!result.applied) return false;
  const journal = {
    trainingLog: result.trainingLog,
    workoutHistory: result.workoutHistory,
    cyclePlans: result.cyclePlans,
    ...(exerciseLoads ? { exerciseLoads } : {}),
  };
  const keys = [TRAINING_LOG_KEY, WORKOUT_HISTORY_KEY, CYCLE_PLANS_KEY, ...(journal.exerciseLoads ? [EXERCISE_LOADS_KEY] : [])];
  const previous = typeof storage.getItem === "function"
    ? new Map(keys.map(key => [key, storage.getItem(key)]))
    : null;
  try {
    storage.setItem(PENDING_COMPLETION_KEY, JSON.stringify(journal));
    storage.setItem(TRAINING_LOG_KEY, JSON.stringify(journal.trainingLog));
    storage.setItem(WORKOUT_HISTORY_KEY, JSON.stringify(journal.workoutHistory));
    storage.setItem(CYCLE_PLANS_KEY, JSON.stringify(journal.cyclePlans));
    if (journal.exerciseLoads) storage.setItem(EXERCISE_LOADS_KEY, JSON.stringify(journal.exerciseLoads));
    storage.removeItem(PENDING_COMPLETION_KEY);
  } catch (error) {
    if (previous) {
      for (const [key, value] of previous) {
        try { if (value === null) storage.removeItem(key); else storage.setItem(key, value); } catch { /* melhor esforço */ }
      }
      try { storage.removeItem(PENDING_COMPLETION_KEY); } catch { /* melhor esforço */ }
    }
    throw error;
  }
  return true;
}

export function recoverPendingWorkoutCompletion(storage) {
  const raw = storage.getItem(PENDING_COMPLETION_KEY);
  if (!raw) return false;
  const journal = JSON.parse(raw);
  storage.setItem(TRAINING_LOG_KEY, JSON.stringify(journal.trainingLog));
  storage.setItem(WORKOUT_HISTORY_KEY, JSON.stringify(journal.workoutHistory));
  storage.setItem(CYCLE_PLANS_KEY, JSON.stringify(journal.cyclePlans));
  if (journal.exerciseLoads) storage.setItem(EXERCISE_LOADS_KEY, JSON.stringify(journal.exerciseLoads));
  storage.removeItem(PENDING_COMPLETION_KEY);
  return true;
}
