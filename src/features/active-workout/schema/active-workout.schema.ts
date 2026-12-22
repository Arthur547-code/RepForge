// src/features/active-workout/schema/active-workout.schema.ts

import { z } from "zod";

// Allowed weight units snapshotted on a workout session from the user's profile.
export const weightUnitSchema = z.enum(["kg", "lb"]);
// Lifecycle states for an active or finished workout session.
export const sessionStatusSchema = z.enum(["in_progress", "completed"]);

// Validates a single logged set nested inside a session exercise.
export const workoutSetSchema = z
  .object({
    id: z.uuid(),
    setNumber: z.number().int().positive(),
    weight: z.number().nonnegative().nullable(),
    reps: z.number().int().nonnegative().nullable(),
    isCompleted: z.boolean(),
    completedAt: z.coerce.date().nullable().optional(),
  })
  .superRefine((value, context) => {
    if (value.isCompleted) {
      if (value.weight === null) {
        context.addIssue({
          code: "custom",
          message: "Completed sets must have a weight value",
          path: ["weight"],
        });
      }
      if (value.reps === null || value.reps <= 0) {
        context.addIssue({
          code: "custom",
          message: "Completed sets must have reps greater than 0",
          path: ["reps"],
        });
      }
    } else if (value.completedAt !== null && value.completedAt !== undefined) {
      context.addIssue({
        code: "custom",
        message: "Incomplete sets cannot have a completedAt timestamp",
        path: ["completedAt"],
      });
    }
  });

// Validates an exercise entry in a session along with its snapshotted targets and sets.
export const workoutSessionExerciseSchema = z
  .object({
    id: z.uuid(),
    exerciseId: z.uuid("Please select a valid exercise"),
    exerciseNameSnapshot: z.string().trim().min(1).max(200),
    position: z.number().int().nonnegative(),
    targetSets: z.number().int().positive(),
    targetRepsMin: z.number().int().positive(),
    targetRepsMax: z.number().int().positive(),
    targetWeight: z.number().nonnegative().nullable().optional(),
    restSeconds: z.number().int().nonnegative().default(90),
    notes: z.string().trim().max(2000).nullable().optional(),
    sets: z.array(workoutSetSchema),
  })
  .superRefine((value, context) => {
    if (value.targetRepsMax < value.targetRepsMin) {
      context.addIssue({
        code: "custom",
        message: "Maximum reps must be greater than or equal to minimum reps",
        path: ["targetRepsMax"],
      });
    }

    const seenSetNumbers = new Set<number>();
    value.sets.forEach((set, index) => {
      if (seenSetNumbers.has(set.setNumber)) {
        context.addIssue({
          code: "custom",
          message: `Duplicate setNumber ${set.setNumber} in exercise`,
          path: ["sets", index, "setNumber"],
        });
      }
      seenSetNumbers.add(set.setNumber);
    });
  });

// Full session payload contract for sync and API validation with lifecycle invariants.
export const workoutSessionSyncSchema = z
  .object({
    id: z.uuid(),
    workoutId: z.uuid().nullable(),
    workoutNameSnapshot: z.string().trim().min(1).max(100),
    weightUnit: weightUnitSchema,
    status: sessionStatusSchema,
    startedAt: z.coerce.date(),
    completedAt: z.coerce.date().nullable(),
    durationSeconds: z.number().int().nonnegative().nullable(),
    exercises: z.array(workoutSessionExerciseSchema),
  })
  .superRefine((value, context) => {
    if (value.status === "completed") {
      if (value.completedAt === null) {
        context.addIssue({
          code: "custom",
          message: "Completed sessions must have a completedAt timestamp",
          path: ["completedAt"],
        });
      }

      if (value.durationSeconds === null) {
        context.addIssue({
          code: "custom",
          message: "Completed sessions must have a durationSeconds value",
          path: ["durationSeconds"],
        });
      }
    }

    if (value.status === "in_progress") {
      if (value.completedAt !== null) {
        context.addIssue({
          code: "custom",
          message: "In-progress sessions cannot have a completedAt timestamp",
          path: ["completedAt"],
        });
      }

      if (value.durationSeconds !== null) {
        context.addIssue({
          code: "custom",
          message: "In-progress sessions cannot have a durationSeconds value",
          path: ["durationSeconds"],
        });
      }
    }

    const seenPositions = new Set<number>();
    value.exercises.forEach((exercise, index) => {
      if (seenPositions.has(exercise.position)) {
        context.addIssue({
          code: "custom",
          message: `Duplicate exercise position ${exercise.position} in session`,
          path: ["exercises", index, "position"],
        });
      }
      seenPositions.add(exercise.position);
    });
  });

// Validates live weight/reps edits on an unlocked set.
export const updateSetInputSchema = z.object({
  weight: z.number().nonnegative().nullable().optional(),
  reps: z.number().int().nonnegative().nullable().optional(),
});

// Validates personal notes saved for an exercise during a session.
export const updateExerciseNotesSchema = z.object({
  notes: z.string().trim().max(2000).nullable(),
});

// Validates adding a new exercise mid-workout with default target values.
export const addSessionExerciseSchema = z
  .object({
    exerciseId: z.uuid("Please select a valid exercise"),
    exerciseNameSnapshot: z.string().trim().min(1).max(200),
    targetSets: z.number().int().positive().default(3),
    targetRepsMin: z.number().int().positive().default(10),
    targetRepsMax: z.number().int().positive().default(10),
    targetWeight: z.number().nonnegative().nullable().optional(),
    restSeconds: z.number().int().nonnegative().default(90),
  })
  .refine((value) => value.targetRepsMax >= value.targetRepsMin, {
    message: "Maximum reps must be greater than or equal to minimum reps",
    path: ["targetRepsMax"],
  });

export type WeightUnit = z.infer<typeof weightUnitSchema>;
export type SessionStatus = z.infer<typeof sessionStatusSchema>;
export type WorkoutSetInput = z.infer<typeof workoutSetSchema>;
export type WorkoutSessionExerciseInput = z.infer<
  typeof workoutSessionExerciseSchema
>;
export type WorkoutSessionSyncInput = z.infer<typeof workoutSessionSyncSchema>;
export type UpdateSetInput = z.infer<typeof updateSetInputSchema>;
export type UpdateExerciseNotesInput = z.infer<
  typeof updateExerciseNotesSchema
>;
export type AddSessionExerciseInput = z.infer<typeof addSessionExerciseSchema>;
