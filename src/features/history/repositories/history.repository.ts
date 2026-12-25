// src/features/history/repositories/history.repository.ts

import { and, eq, inArray } from "drizzle-orm";
import { localDb } from "@/db/client";
import { exercises } from "@/db/client/schema/exercise-schema";
import { syncQueue } from "@/db/client/schema/sync-queue-schema";
import {
  workouts,
  workoutSessionExercises,
  workoutSessions,
  workoutSets,
} from "@/db/client/schema/workout-schema";
import type { WorkoutSessionSyncInput } from "@/features/active-workout/schema/active-workout.schema";

type Tx = Parameters<Parameters<typeof localDb.transaction>[0]>[0];

export class HistoryRepository {
  async rehydrateCompletedSessions(
    userId: string,
    serverSessions: WorkoutSessionSyncInput[],
  ): Promise<void> {
    await localDb.transaction(async (tx) => {
      // Step 1: Find unsynced sessions we must NOT overwrite or delete
      const protectedIds = await this.getProtectedSessionIds(tx, userId);

      // Step 2: Delete local sessions that were removed on the server
      await this.deleteRemovedSessions(
        tx,
        userId,
        serverSessions,
        protectedIds,
      );

      if (serverSessions.length === 0) return;

      // Step 3: Load valid local workout & exercise IDs to prevent foreign-key crashes
      const { localWorkoutIds, localExerciseIds } =
        await this.getValidReferenceIds(tx, serverSessions);

      // Step 4: Save or update each completed server session
      for (const session of serverSessions) {
        if (protectedIds.has(session.id) || session.status !== "completed") {
          continue;
        }
        await this.upsertSingleSession(
          tx,
          userId,
          session,
          localWorkoutIds,
          localExerciseIds,
        );
      }
    });
  }

  // --- Helper 1: Protect unsynced sessions ---
  private async getProtectedSessionIds(
    tx: Tx,
    userId: string,
  ): Promise<Set<string>> {
    const queuedRows = await tx
      .select({ entityId: syncQueue.entityId })
      .from(syncQueue)
      .where(
        and(
          eq(syncQueue.userId, userId),
          eq(syncQueue.entity, "workout_session"),
        ),
      );
    return new Set(queuedRows.map((row) => row.entityId));
  }

  // --- Helper 2: Remove sessions deleted from server ---
  private async deleteRemovedSessions(
    tx: Tx,
    userId: string,
    serverSessions: WorkoutSessionSyncInput[],
    protectedIds: Set<string>,
  ): Promise<void> {
    const serverIds = new Set(serverSessions.map((s) => s.id));
    const localCompleted = await tx
      .select({ id: workoutSessions.id })
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.userId, userId),
          eq(workoutSessions.status, "completed"),
        ),
      );

    const idsToDelete = localCompleted
      .map((row) => row.id)
      .filter((id) => !protectedIds.has(id) && !serverIds.has(id));

    if (idsToDelete.length > 0) {
      await tx
        .delete(workoutSessions)
        .where(inArray(workoutSessions.id, idsToDelete));
    }
  }

  // --- Helper 3: Check which workouts & exercises exist locally ---
  private async getValidReferenceIds(
    tx: Tx,
    serverSessions: WorkoutSessionSyncInput[],
  ) {
    const workoutIds = [
      ...new Set(
        serverSessions
          .map((s) => s.workoutId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const exerciseIds = [
      ...new Set(
        serverSessions.flatMap((s) => s.exercises.map((e) => e.exerciseId)),
      ),
    ];

    const [existingWorkouts, existingExercises] = await Promise.all([
      workoutIds.length
        ? tx
            .select({ id: workouts.id })
            .from(workouts)
            .where(inArray(workouts.id, workoutIds))
        : [],
      exerciseIds.length
        ? tx
            .select({ id: exercises.id })
            .from(exercises)
            .where(inArray(exercises.id, exerciseIds))
        : [],
    ]);

    return {
      localWorkoutIds: new Set(existingWorkouts.map((row) => row.id)),
      localExerciseIds: new Set(existingExercises.map((row) => row.id)),
    };
  }

  // --- Helper 4: Save one session, its exercises, and its sets ---
  private async upsertSingleSession(
    tx: Tx,
    userId: string,
    item: WorkoutSessionSyncInput,
    localWorkoutIds: Set<string>,
    localExerciseIds: Set<string>,
  ): Promise<void> {
    const now = new Date();
    const resolvedWorkoutId =
      item.workoutId && localWorkoutIds.has(item.workoutId)
        ? item.workoutId
        : null;

    await tx
      .insert(workoutSessions)
      .values({
        id: item.id,
        userId,
        workoutId: resolvedWorkoutId,
        workoutNameSnapshot: item.workoutNameSnapshot,
        weightUnit: item.weightUnit,
        status: "completed",
        startedAt: item.startedAt,
        completedAt: item.completedAt,
        durationSeconds: item.durationSeconds,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: workoutSessions.id,
        set: {
          workoutId: resolvedWorkoutId,
          workoutNameSnapshot: item.workoutNameSnapshot,
          weightUnit: item.weightUnit,
          status: "completed",
          startedAt: item.startedAt,
          completedAt: item.completedAt,
          durationSeconds: item.durationSeconds,
          updatedAt: now,
        },
      });

    await tx
      .delete(workoutSessionExercises)
      .where(eq(workoutSessionExercises.sessionId, item.id));

    const validExercises = item.exercises.filter((e) =>
      localExerciseIds.has(e.exerciseId),
    );
    if (validExercises.length === 0) return;

    await tx.insert(workoutSessionExercises).values(
      validExercises.map((exercise) => ({
        id: exercise.id,
        sessionId: item.id,
        exerciseId: exercise.exerciseId,
        exerciseNameSnapshot: exercise.exerciseNameSnapshot,
        position: exercise.position,
        targetSets: exercise.targetSets,
        targetRepsMin: exercise.targetRepsMin,
        targetRepsMax: exercise.targetRepsMax,
        targetWeight: exercise.targetWeight ?? null,
        restSeconds: exercise.restSeconds,
        notes: exercise.notes ?? null,
        createdAt: now,
        updatedAt: now,
      })),
    );

    const allSets = validExercises.flatMap((exercise) =>
      exercise.sets.map((set) => ({
        id: set.id,
        sessionExerciseId: exercise.id,
        setNumber: set.setNumber,
        weight: set.weight,
        reps: set.reps,
        isCompleted: set.isCompleted,
        completedAt: set.completedAt ?? null,
        createdAt: now,
        updatedAt: now,
      })),
    );

    if (allSets.length > 0) {
      await tx.insert(workoutSets).values(allSets);
    }
  }
}

export const historyRepository = new HistoryRepository();
