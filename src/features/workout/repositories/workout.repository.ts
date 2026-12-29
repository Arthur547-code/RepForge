// src/features/workout/repositories/workout.repository.ts
import { localDb } from "@/db/client";
import * as Crypto from "expo-crypto";
import {
  workouts,
  workoutExercises,
  LocalWorkout,
  LocalWorkoutExercise,
  NewLocalWorkout,
  NewLocalWorkoutExercise,
} from "@/db/client/schema/workout-schema";
import { exercises } from "@/db/client/schema/exercise-schema";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";

export interface WorkoutWithExercises extends LocalWorkout {
  items: (LocalWorkoutExercise & {
    exerciseName: string;
    primaryMuscle: string | null;
    exerciseImage: string | null;
  })[];
}

export type SaveWorkoutRepositoryInput = Omit<
  NewLocalWorkout,
  "id" | "createdAt" | "updatedAt"
> & {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  exercises: Omit<
    NewLocalWorkoutExercise,
    "id" | "workoutId" | "createdAt" | "updatedAt"
  >[];
};

type WorkoutDb = typeof localDb;

function buildWorkoutWithExercises(
  rows: {
    workout: LocalWorkout;
    item: LocalWorkoutExercise | null;
    exercise: {
      name: string;
      primaryMuscle: string | null;
      images: string | null;
    } | null;
  }[],
): WorkoutWithExercises[] {
  if (rows.length === 0) return [];

  if (rows.length === 1 && !rows[0].item) {
    // Single workout with no exercises
    return [{ ...rows[0].workout, items: [] }];
  }

  // Deduplicate workout rows and build WorkoutWithExercises[]
  const workoutsById = new Map<string, WorkoutWithExercises>();

  const getFirstExerciseImage = (images: string | null): string | null => {
    if (!images) return null;

    try {
      const parsed = JSON.parse(images);
      return Array.isArray(parsed) && typeof parsed[0] === "string"
        ? parsed[0]
        : null;
    } catch {
      return null;
    }
  };

  for (const row of rows) {
    const workout = workoutsById.get(row.workout.id) ?? {
      ...row.workout,
      items: [],
    };

    if (row.item) {
      workout.items.push({
        ...row.item,
        exerciseName: row.exercise?.name ?? "Unknown exercise",
        primaryMuscle: row.exercise?.primaryMuscle ?? null,
        exerciseImage: getFirstExerciseImage(row.exercise?.images ?? null),
      });
    }

    workoutsById.set(row.workout.id, workout);
  }

  return [...workoutsById.values()];
}

export const workoutRepository = {
  async transaction<T>(callback: (tx: any) => Promise<T>): Promise<T> {
    return localDb.transaction(callback);
  },

  async saveWorkout(input: SaveWorkoutRepositoryInput, tx?: any) {
    const db = (tx ?? localDb) as WorkoutDb;

    const saved = await db
      .insert(workouts)
      .values({
        id: input.id,
        userId: input.userId,
        name: input.name,
        description: input.description,
        image: input.image,
        imageLocalUri: input.imageLocalUri,
        imagePublicId: input.imagePublicId,
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
      })
      .onConflictDoUpdate({
        target: workouts.id,
        set: {
          name: input.name,
          description: input.description,
          image: input.image,
          imageLocalUri: input.imageLocalUri,
          imagePublicId: input.imagePublicId,
          updatedAt: input.updatedAt,
        },
      })
      .returning()
      .get();

    await db
      .delete(workoutExercises)
      .where(eq(workoutExercises.workoutId, input.id));

    const exerciseIds = input.exercises.map((exercise) => exercise.exerciseId);
    const availableExercises = exerciseIds.length
      ? await db
          .select({ id: exercises.id })
          .from(exercises)
          .where(inArray(exercises.id, exerciseIds))
      : [];
    const availableIds = new Set(
      availableExercises.map((exercise) => exercise.id),
    );

    const localItems = input.exercises
      .filter((exercise) => availableIds.has(exercise.exerciseId))
      .map((exercise) => ({
        id: Crypto.randomUUID(),
        workoutId: input.id,
        exerciseId: exercise.exerciseId,
        position: exercise.position,
        targetSets: exercise.targetSets,
        targetRepsMin: exercise.targetRepsMin,
        targetRepsMax: exercise.targetRepsMax,
        targetWeight: exercise.targetWeight ?? null,
        restSeconds: exercise.restSeconds,
        notes: exercise.notes ?? null,
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
      }));

    if (localItems.length > 0) {
      await db.insert(workoutExercises).values(localItems);
    }

    return saved;
  },

  async deleteWorkout(
    userId: string,
    workoutId: string,
    deletedAt: Date,
    tx?: any,
  ) {
    const db = (tx ?? localDb) as WorkoutDb;

    return db
      .update(workouts)
      .set({ deletedAt, updatedAt: deletedAt })
      .where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId)))
      .returning({ id: workouts.id })
      .get();
  },

  async getById(id: string): Promise<WorkoutWithExercises | null> {
    const rows = await localDb
      .select({
        workout: workouts,
        item: workoutExercises,
        exercise: {
          name: exercises.name,
          primaryMuscle: exercises.primaryMuscle,
          images: exercises.images,
        },
      })
      .from(workouts)
      .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
      .leftJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
      .where(eq(workouts.id, id))
      .orderBy(asc(workoutExercises.position));

    const mappedWorkouts = buildWorkoutWithExercises(rows);
    return mappedWorkouts.length > 0 ? mappedWorkouts[0] : null;
  },

  async updateImageMetadata(
    id: string,
    metadata: { image: string; imagePublicId: string },
  ) {
    await localDb
      .update(workouts)
      .set({ ...metadata, updatedAt: new Date() })
      .where(eq(workouts.id, id));
  },

  async clearLocalImage(id: string) {
    await localDb
      .update(workouts)
      .set({ imageLocalUri: null, updatedAt: new Date() })
      .where(eq(workouts.id, id));
  },

  async restore(id: string) {
    await localDb
      .update(workouts)
      .set({ deletedAt: null, updatedAt: new Date() })
      .where(eq(workouts.id, id));
  },

  async getActiveWorkouts(userId: string): Promise<WorkoutWithExercises[]> {
    const rows = await localDb
      .select({
        workout: workouts,
        item: workoutExercises,
        exercise: {
          name: exercises.name,
          primaryMuscle: exercises.primaryMuscle,
          images: exercises.images,
        },
      })
      .from(workouts)
      .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
      .leftJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
      .where(and(eq(workouts.userId, userId), isNull(workouts.deletedAt)))
      .orderBy(desc(workouts.createdAt), asc(workoutExercises.position));

    const mappedWorkouts = buildWorkoutWithExercises(rows);
    return mappedWorkouts;
  },
};
