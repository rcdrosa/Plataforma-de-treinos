import type { CyclePlan, WorkoutLetter } from "../../types";

export const workoutLetters: WorkoutLetter[] = ["A", "B", "C", "D"];

export function sequenceLabel(count: number) {
  return workoutLetters.slice(0, Math.max(1, Math.min(4, count))).join("");
}

export function normalizeCyclePlan(
  plan: Partial<CyclePlan> | undefined,
  defaultWorkoutIds: string[],
  today: string,
): CyclePlan {
  const workoutIds = Array.isArray(plan?.workoutIds) && plan.workoutIds.length
    ? plan.workoutIds.slice(0, 4)
    : defaultWorkoutIds;
  return {
    totalCycles: Math.max(1, Number(plan?.totalCycles) || 6),
    workoutIds,
    completed: Array.isArray(plan?.completed) ? plan.completed : [],
    assignedAt: plan?.assignedAt || today,
    updatedAt: plan?.updatedAt || plan?.assignedAt || today,
  };
}

export function workoutProgress(completedCount: number, workoutCount: number) {
  const safeWorkoutCount = Math.max(1, workoutCount);
  return {
    nextIndex: completedCount % safeWorkoutCount,
    nextLetter: workoutLetters[completedCount % safeWorkoutCount],
    cycleNumber: Math.floor(completedCount / safeWorkoutCount) + 1,
  };
}

export function experienceForWorkouts(totalWorkouts: number, level: number) {
  const totalXp = totalWorkouts * 200;
  const levelXpTarget = level * 1000;
  return {
    totalXp,
    levelXpTarget,
    progress: Math.min(100, Math.round((totalXp / levelXpTarget) * 100)),
  };
}
