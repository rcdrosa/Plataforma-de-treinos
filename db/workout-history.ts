import { desc, eq } from "drizzle-orm";
import { ensureWorkoutHistorySchema, getDb, type D1Binding } from ".";
import { workoutHistoryRecords } from "./schema";

export type WorkoutHistoryPayload = {
  id?: string;
  studentName?: string;
  workoutId?: string;
  workoutName?: string;
  letter?: string;
  date?: string;
  completedAt?: string;
  [key: string]: unknown;
};

export function isValidWorkoutHistoryEntry(entry: WorkoutHistoryPayload) {
  return Boolean(
    entry.id?.trim() &&
    entry.studentName?.trim() &&
    entry.workoutId?.trim() &&
    entry.workoutName?.trim() &&
    entry.letter?.trim() &&
    entry.date?.trim() &&
    entry.completedAt?.trim(),
  );
}

export async function listWorkoutHistory(database: D1Binding) {
  await ensureWorkoutHistorySchema(database);
  const rows = await getDb(database)
    .select()
    .from(workoutHistoryRecords)
    .orderBy(desc(workoutHistoryRecords.completedAt), desc(workoutHistoryRecords.id));

  return rows.flatMap((row) => {
    try {
      return [JSON.parse(row.snapshotJson) as WorkoutHistoryPayload];
    } catch {
      return [];
    }
  });
}

export async function saveWorkoutHistory(database: D1Binding, entries: WorkoutHistoryPayload[]) {
  await ensureWorkoutHistorySchema(database);
  await getDb(database)
    .insert(workoutHistoryRecords)
    .values(entries.map((entry) => ({
      id: entry.id!.trim(),
      studentName: entry.studentName!.trim(),
      workoutId: entry.workoutId!.trim(),
      workoutName: entry.workoutName!.trim(),
      workoutLetter: entry.letter!.trim(),
      completedDate: entry.date!.trim(),
      completedAt: entry.completedAt!.trim(),
      snapshotJson: JSON.stringify(entry),
    })))
    .onConflictDoNothing();
}

export async function deleteWorkoutHistory(database: D1Binding, id: string) {
  await ensureWorkoutHistorySchema(database);
  await getDb(database).delete(workoutHistoryRecords).where(eq(workoutHistoryRecords.id, id));
}
