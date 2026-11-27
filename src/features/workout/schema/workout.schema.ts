// src\features\workout\schema\workout.schema.ts

import { z } from "zod";

export const workoutExerciseSchema = z
  .object({
    id: z.uuid().optional(),
    exerciseId: z.uuid("Please select an exercise"),
    position: z.number().int().nonnegative(),
    targetSets: z.number().int().positive(),
    targetRepsMin: z.number().int().positive(),
    targetRepsMax: z.number().int().positive(),
    restSeconds: z.number().int().nonnegative().default(90),
    targetWeight: z.number().nonnegative().nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((value) => value.targetRepsMax >= value.targetRepsMin, {
    message: "Maximum reps must be greater than or equal to minimum reps",
    path: ["targetRepsMax"],
  });

export const workoutSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Workout name is required").max(100),
  description: z.string().trim().max(1000).nullable().optional(),
  // This may be a local asset URI or a remote image URL, so URL validation is avoided.
  image: z.string().trim().max(2048).nullable().optional(),
  exercises: z.array(workoutExerciseSchema),
});

export type WorkoutInput = z.infer<typeof workoutSchema>;
export type WorkoutExerciseInput = z.infer<typeof workoutExerciseSchema>;
