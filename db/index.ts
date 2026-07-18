import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export type D1Binding = Parameters<typeof drizzle>[0];

function requireD1(database?: D1Binding) {
  if (!database) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` or let your control plane inject the real binding values before using the database."
    );
  }

  return database;
}

export function getDb(database?: D1Binding) {
  return drizzle(requireD1(database), { schema });
}

export async function ensureWorkoutHistorySchema(database: D1Binding) {
  const d1 = requireD1(database);
  await d1.batch([
    d1.prepare(`CREATE TABLE IF NOT EXISTS workout_history_records (
      id TEXT PRIMARY KEY NOT NULL,
      student_name TEXT NOT NULL,
      workout_id TEXT NOT NULL,
      workout_name TEXT NOT NULL,
      workout_letter TEXT NOT NULL,
      completed_date TEXT NOT NULL,
      completed_at TEXT NOT NULL,
      snapshot_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    d1.prepare("CREATE INDEX IF NOT EXISTS workout_history_student_date_idx ON workout_history_records (student_name, completed_at DESC)"),
  ]);
}
