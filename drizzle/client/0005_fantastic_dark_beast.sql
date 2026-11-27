CREATE TABLE `workout_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`workout_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	`target_sets` integer NOT NULL,
	`target_reps_min` integer NOT NULL,
	`target_reps_max` integer NOT NULL,
	`rest_seconds` integer DEFAULT 90 NOT NULL,
	`target_weight` real,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`workout_id`) REFERENCES `workouts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "workout_exercises_valid_targets" CHECK(
        "workout_exercises"."position" >= 0
        AND "workout_exercises"."target_sets" > 0
        AND "workout_exercises"."target_reps_min" > 0
        AND "workout_exercises"."target_reps_max" >= "workout_exercises"."target_reps_min"
        AND "workout_exercises"."rest_seconds" >= 0
        AND ("workout_exercises"."target_weight" IS NULL OR "workout_exercises"."target_weight" >= 0)
      )
);
--> statement-breakpoint
CREATE INDEX `idx_workout_exercises_order` ON `workout_exercises` (`workout_id`,`position`);--> statement-breakpoint
CREATE TABLE `workouts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `idx_workouts_user_deleted` ON `workouts` (`user_id`,`deleted_at`);