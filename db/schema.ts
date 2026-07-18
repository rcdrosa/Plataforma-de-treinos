import { sql } from "drizzle-orm";
import { text } from "drizzle-orm/sqlite-core";
import { sqliteTable } from "drizzle-orm/sqlite-core";

export const workoutHistoryRecords = sqliteTable("workout_history_records", {
  id: text("id").primaryKey(),
  studentName: text("student_name").notNull(),
  workoutId: text("workout_id").notNull(),
  workoutName: text("workout_name").notNull(),
  workoutLetter: text("workout_letter").notNull(),
  completedDate: text("completed_date").notNull(),
  completedAt: text("completed_at").notNull(),
  snapshotJson: text("snapshot_json").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
