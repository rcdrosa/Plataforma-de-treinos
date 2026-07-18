import type {
  ExerciseLoadHistory,
  ExerciseSubstitution,
  LoadEntry,
  WorkoutHistoryBlock,
  WorkoutTemplate,
} from "../../types";

export function normalizeExerciseSearch(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

export function adjustedNumericLoad(load: string, percent: number) {
  const match = load.trim().match(/^(\d+(?:[.,]\d+)?)\s*kg$/i);
  if (!match) return null;
  const base = Number(match[1].replace(",", "."));
  if (!Number.isFinite(base)) return null;
  const adjusted = Math.round(base * (percent / 100) * 100) / 100;
  return `${adjusted.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`;
}

export function exerciseLoadEntries(
  studentLoads: Record<string, LoadEntry[]>,
  exerciseName: string,
) {
  const normalizedName = normalizeExerciseSearch(exerciseName);
  const combined = Object.entries(studentLoads).flatMap(([savedName, entries], sourceIndex) =>
    normalizeExerciseSearch(savedName) === normalizedName
      ? entries.map((entry, entryIndex) => ({ ...entry, order: sourceIndex * 10000 + entryIndex }))
      : [],
  );
  const seen = new Set<string>();
  return combined
    .sort((a, b) => b.date.localeCompare(a.date) || a.order - b.order)
    .filter((entry) => {
      const key = `${entry.date}|${entry.load}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map(({ load, date }) => ({ load, date }));
}

export function applyExerciseSubstitutions(
  workout: WorkoutTemplate,
  substitutions: ExerciseSubstitution[],
) {
  if (!substitutions.length) return workout;
  return {
    ...workout,
    blocks: workout.blocks.map((block) => ({
      ...block,
      exercises: block.exercises.map((exercise) => {
        const latest = [...substitutions]
          .reverse()
          .find((change) => change.blockId === block.id && change.exerciseId === exercise.id);
        return latest
          ? {
              ...exercise,
              name: latest.replacementName,
              repetitions: latest.repetitions,
              defaultLoad: latest.defaultLoad,
            }
          : exercise;
      }),
    })),
  };
}

export function snapshotWorkoutBlocks(
  workout: WorkoutTemplate,
  studentName: string,
  loadHistory: ExerciseLoadHistory,
  catalogLoad: (exerciseName: string) => string,
  loadPercent?: number,
): WorkoutHistoryBlock[] {
  return workout.blocks.map((block) => ({
    id: block.id,
    name: block.name,
    rounds: block.rounds,
    exercises: block.exercises.map((exercise) => {
      const baseLoad =
        exerciseLoadEntries(loadHistory[studentName] || {}, exercise.name)[0]?.load ||
        exercise.defaultLoad ||
        catalogLoad(exercise.name);
      const adjustedLoad = loadPercent ? adjustedNumericLoad(baseLoad, loadPercent) : null;
      return {
        id: exercise.id,
        name: exercise.name,
        repetitions: exercise.repetitions,
        load: adjustedLoad || baseLoad,
        ...(adjustedLoad && adjustedLoad !== baseLoad ? { baseLoad } : {}),
      };
    }),
  }));
}
