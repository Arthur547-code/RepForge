CREATE TYPE "public"."workout_session_status" AS ENUM('in_progress', 'completed');--> statement-breakpoint
CREATE TABLE "workout_session_exercises" (
	"id" uuid PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"exercise_name_snapshot" text NOT NULL,
	"position" integer NOT NULL,
	"target_sets" integer NOT NULL,
	"target_reps_min" integer NOT NULL,
	"target_reps_max" integer NOT NULL,
	"target_weight" real,
	"rest_seconds" integer DEFAULT 90 NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workout_session_exercises_valid_values" CHECK (
        "workout_session_exercises"."position" >= 0
        AND "workout_session_exercises"."target_sets" > 0
        AND "workout_session_exercises"."target_reps_min" > 0
        AND "workout_session_exercises"."target_reps_max" >= "workout_session_exercises"."target_reps_min"
        AND "workout_session_exercises"."rest_seconds" >= 0
        AND ("workout_session_exercises"."target_weight" IS NULL OR "workout_session_exercises"."target_weight" >= 0)
      )
);
--> statement-breakpoint
CREATE TABLE "workout_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"workout_id" uuid,
	"workout_name_snapshot" text NOT NULL,
	"weight_unit" "weight_unit" DEFAULT 'kg' NOT NULL,
	"status" "workout_session_status" DEFAULT 'in_progress' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"duration_seconds" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workout_sets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"session_exercise_id" uuid NOT NULL,
	"set_number" integer NOT NULL,
	"weight" real,
	"reps" integer,
	"is_completed" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workout_sets_valid_values" CHECK (
        "workout_sets"."set_number" > 0
        AND ("workout_sets"."weight" IS NULL OR "workout_sets"."weight" >= 0)
        AND ("workout_sets"."reps" IS NULL OR "workout_sets"."reps" >= 0)
      )
);
--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "next_session_date" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "recurrence_days" integer DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_session_exercises" ADD CONSTRAINT "workout_session_exercises_session_id_workout_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."workout_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_session_exercises" ADD CONSTRAINT "workout_session_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_sessions" ADD CONSTRAINT "workout_sessions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_sessions" ADD CONSTRAINT "workout_sessions_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_sets" ADD CONSTRAINT "workout_sets_session_exercise_id_workout_session_exercises_id_fk" FOREIGN KEY ("session_exercise_id") REFERENCES "public"."workout_session_exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_session_exercises_order" ON "workout_session_exercises" USING btree ("session_id","position");--> statement-breakpoint
CREATE INDEX "idx_session_exercises_exercise" ON "workout_session_exercises" USING btree ("exercise_id");--> statement-breakpoint
CREATE INDEX "idx_workout_sessions_user_status" ON "workout_sessions" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "idx_workout_sessions_workout_completed" ON "workout_sessions" USING btree ("workout_id","completed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uniq_workout_sessions_user_active" ON "workout_sessions" USING btree ("user_id") WHERE "workout_sessions"."status" = 'in_progress';--> statement-breakpoint
CREATE UNIQUE INDEX "uniq_workout_sets_exercise_set_number" ON "workout_sets" USING btree ("session_exercise_id","set_number");