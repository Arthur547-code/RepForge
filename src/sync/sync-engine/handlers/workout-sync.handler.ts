// src\sync\sync-engine\handlers\workout-sync.handler.ts
import { authClient } from "@/lib/auth/auth-client";
import { workoutRepository } from "@/features/workout/repositories/workout.repository";
import { cloudinaryUploadService } from "@/lib/cloudinary/cloudinary-upload.service";
import { workoutImageService } from "@/features/workout/services/workout-image.service";
import { clientEnv } from "@/env/client";
import type { SyncQueueRow } from "@/db/client/schema/sync-queue-schema";

const BASE_URL = clientEnv.EXPO_PUBLIC_API_URL;

export const workoutSyncHandler = {
  async handle(item: SyncQueueRow): Promise<void> {
    const { operation, entityId } = item;

    if (operation === "delete") {
      const response = await authClient.$fetch(`${BASE_URL}/api/workouts`, {
        method: "DELETE",
        body: { id: entityId },
      });

      if (response.error) {
        throw new Error(
          `Workout delete sync failed with status ${response.error.status}: ${response.error.message}`
        );
      }
      return;
    }

    let workout = await workoutRepository.getById(entityId);
    if (!workout) {
      throw new Error(
        `Workout ${entityId} was not found locally while syncing`,
      );
    }

    if (workout.imageLocalUri && !workout.image) {
      const uploaded = await cloudinaryUploadService.uploadImageFromUri(
        workout.imageLocalUri
      );

      await workoutRepository.updateImageMetadata(entityId, {
        image: uploaded.secure_url,
        imagePublicId: uploaded.public_id,
      });

      workout = await workoutRepository.getById(entityId);
      if (!workout) {
        throw new Error(
          `Workout ${entityId} disappeared after image upload`,
        );
      }
    }

    const response = await authClient.$fetch(`${BASE_URL}/api/workouts`, {
      method: "POST",
      body: {
        id: workout.id,
        name: workout.name,
        description: workout.description,
        image: workout.image,
        imagePublicId: workout.imagePublicId,
        exercises: workout.items.map((item) => ({
          id: item.exerciseId,
          position: item.position,
          targetSets: item.targetSets,
          targetRepsMin: item.targetRepsMin,
          targetRepsMax: item.targetRepsMax,
          restSeconds: item.restSeconds,
          targetWeight: item.targetWeight ?? null,
          notes: item.notes ?? null,
        })),
      },
    });

    if (response.error) {
      throw new Error(
        `Workout sync failed with status ${response.error.status}: ${response.error.message}`
      );
    }

    if (workout.imageLocalUri) {
      await workoutImageService.delete(workout.imageLocalUri);
      await workoutRepository.clearLocalImage(workout.id);
    }
  },
};
