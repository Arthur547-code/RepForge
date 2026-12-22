CREATE TABLE `workout_session_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`exercise_name_snapshot` text NOT NULL,
	`position` integer NOT NULL,
	`target_sets` integer NOT NULL,
	`target_reps_min` integer NOT NULL,
	`target_reps_max` integer NOT NULL,
	`target_weight` real,
	`rest_seconds` integer DEFAULT 90 NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `workout_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "workout_session_exercises_valid_values" CHECK(
        "workout_session_exercises"."position" >= 0
        AND "workout_session_exercises"."target_sets" > 0
        AND "workout_session_exercises"."target_reps_min" > 0
        AND "workout_session_exercises"."target_reps_max" >= "workout_session_exercises"."target_reps_min"
        AND "workout_session_exercises"."rest_seconds" >= 0
        AND ("workout_session_exercises"."target_weight" IS NULL OR "workout_session_exercises"."target_weight" >= 0)
      )
);
--> statement-breakpoint
CREATE INDEX `idx_session_exercises_order` ON `workout_session_exercises` (`session_id`,`position`);--> statement-breakpoint
CREATE INDEX `idx_session_exercises_exercise` ON `workout_session_exercises` (`exercise_id`);--> statement-breakpoint
CREATE TABLE `workout_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`workout_id` text,
	`workout_name_snapshot` text NOT NULL,
	`weight_unit` text DEFAULT 'kg' NOT NULL,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`started_at` integer NOT NULL,
	`completed_at` integer,
	`duration_seconds` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`workout_id`) REFERENCES `workouts`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_workout_sessions_user_status` ON `workout_sessions` (`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_workout_sessions_workout_completed` ON `workout_sessions` (`workout_id`,`completed_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `uniq_workout_sessions_user_active` ON `workout_sessions` (`user_id`) WHERE "workout_sessions"."status" = 'in_progress';--> statement-breakpoint
CREATE TABLE `workout_sets` (
	`id` text PRIMARY KEY NOT NULL,
	`session_exercise_id` text NOT NULL,
	`set_number` integer NOT NULL,
	`weight` real,
	`reps` integer,
	`is_completed` integer DEFAULT false NOT NULL,
	`completed_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`session_exercise_id`) REFERENCES `workout_session_exercises`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "workout_sets_valid_values" CHECK(
        "workout_sets"."set_number" > 0
        AND ("workout_sets"."weight" IS NULL OR "workout_sets"."weight" >= 0)
        AND ("workout_sets"."reps" IS NULL OR "workout_sets"."reps" >= 0)
      )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uniq_workout_sets_exercise_set_number` ON `workout_sets` (`session_exercise_id`,`set_number`);--> statement-breakpoint
ALTER TABLE `workouts` ADD `next_session_date` integer;--> statement-breakpoint
ALTER TABLE `workouts` ADD `recurrence_days` integer DEFAULT 7 NOT NULL;