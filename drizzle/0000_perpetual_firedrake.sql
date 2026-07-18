CREATE TABLE `workout_history_records` (
	`id` text PRIMARY KEY NOT NULL,
	`student_name` text NOT NULL,
	`workout_id` text NOT NULL,
	`workout_name` text NOT NULL,
	`workout_letter` text NOT NULL,
	`completed_date` text NOT NULL,
	`completed_at` text NOT NULL,
	`snapshot_json` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
