// src\features\workout\services\workout.service.ts
import * as Crypto from "expo-crypto";
import { syncTrigger } from "@/sync/sync-trigger";
import { syncQueueRepository } from "@/sync/queue/sync-queue.repository";
import { workoutImageService } from "./workout-image.service";
import { workoutRepository } from "../repositories/workout.repository";
import { toWorkoutCardViewModel } from "../mappers/workout-card.mapper";

export interface SaveWorkoutInput {
  id?: string;
  userId: string;
  name: string;
  description: string;
  imageUri?: string | null;
  exercises: {
    id: string;
    name: string;
    sets: number;
    repsMin: number;
    repsMax: number;
    rest: number;
  }[];
}

export const workoutService = {
  async saveWorkout(input: SaveWorkoutInput) {
    const workoutId = input.id ?? Crypto.randomUUID();
    const now = new Date();
    const existingWorkout = input.id
      ? await workoutRepository.getById(input.id)
      : null;
    const previousLocalImageUri = existingWorkout?.imageLocalUri ?? null;
    let imageLocalUri: string | null = null;
    let newlyPersistedImageUri: string | null = null;

    try {
      if (input.imageUri && !input.imageUri.startsWith("http")) {
        if (input.imageUri === previousLocalImageUri) {
          imageLocalUri = previousLocalImageUri;
        } else {
          newlyPersistedImageUri = await workoutImageService.persist(
            input.imageUri,
            workoutId,
          );
          imageLocalUri = newlyPersistedImageUri;
        }
      }

      const isKeepingRemoteImage =
        Boolean(input.imageUri?.startsWith("http")) &&
        input.imageUri === existingWorkout?.image;

      const resolvedImage = input.imageUri?.startsWith("http")
        ? input.imageUri
        : null;

      const resolvedImagePublicId = isKeepingRemoteImage
        ? (existingWorkout?.imagePublicId ?? null)
        : null;

      const existingItemsByExerciseId = new Map(
        existingWorkout?.items.map((item) => [item.exerciseId, item]) ?? [],
      );

      const mappedExercises = input.exercises.map((exercise, position) => {
        const previousItem = existingItemsByExerciseId.get(exercise.id);
        return {
          exerciseId: exercise.id,
          position,
          targetSets: exercise.sets,
          targetRepsMin: exercise.repsMin,
          targetRepsMax: exercise.repsMax,
          targetWeight: previousItem?.targetWeight ?? null,
          restSeconds: exercise.rest,
          notes: previousItem?.notes ?? null,
        };
      });

      const savedWorkout = await workoutRepository.transaction(async (tx) => {
        const saved = await workoutRepository.saveWorkout(
          {
            id: workoutId,
            userId: input.userId,
            name: input.name.trim(),
            description: input.description.trim() || null,
            image: resolvedImage,
            imageLocalUri,
            imagePublicId: resolvedImagePublicId,
            createdAt: now,
            updatedAt: now,
            exercises: mappedExercises,
          },
          tx,
        );

        await syncQueueRepository.enqueue(
          {
            userId: input.userId,
            entity: "workout",
            operation: input.id ? "update" : "create",
            entityId: workoutId,
            payload: {
              id: workoutId,
              name: saved.name,
              description: saved.description,
              image: saved.image,
              imagePublicId: saved.imagePublicId,
              exercises: mappedExercises,
            },
          },
          tx,
        );

        return saved;
      });

      if (
        previousLocalImageUri &&
        previousLocalImageUri !== imageLocalUri
      ) {
        await workoutImageService.delete(previousLocalImageUri);
      }

      syncTrigger.requestSync();

      return savedWorkout;
    } catch (error) {
      await workoutImageService.delete(newlyPersistedImageUri);
      throw error;
    }
  },

  async getWorkoutById(id: string) {
    return workoutRepository.getById(id);
  },

  async getUserWorkouts(userId: string) {
    const workouts = await workoutRepository.getActiveWorkouts(userId);

    return workouts.map((workout) =>
      toWorkoutCardViewModel(workout),
    );
  },

  async deleteWorkout(userId: string, workoutId: string) {
    const now = new Date();

    await workoutRepository.transaction(async (tx) => {
      await workoutRepository.deleteWorkout(userId, workoutId, now, tx);

      await syncQueueRepository.enqueue(
        {
          userId,
          entity: "workout",
          operation: "delete",
          entityId: workoutId,
          payload: { id: workoutId },
        },
        tx,
      );
    });

    syncTrigger.requestSync();
  },
};
