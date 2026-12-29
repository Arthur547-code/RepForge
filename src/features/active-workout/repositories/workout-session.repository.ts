// src/features/active-workout/repositories/workout-session.repository.ts

import * as Crypto from "expo-crypto";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { localDb } from "@/db/client";
import { exercises } from "@/db/client/schema/exercise-schema";
import {
  workoutExercises,
  workouts,
  workoutSessionExercises,
  workoutSessions,
  workoutSets,
} from "@/db/client/schema/workout-schema";
import { syncQueueRepository } from "@/sync/queue/sync-queue.repository";
import {
  ActiveWorkoutSession,
  type FinishSessionResult,
} from "../domain/active-workout-session";
import type {
  WeightUnit,
  WorkoutSessionExerciseInput,
  WorkoutSetInput,
} from "../schema/active-workout.schema";

export interface PreviousSetPerformance {
  setNumber: number;
  weight: number | null;
  reps: number | null;
  weightUnit: WeightUnit;
}

export interface CompletedSessionSummary {
  id: string;
  workoutId: string | null;
  workoutNameSnapshot: string;
  weightUnit: WeightUnit;
  startedAt: Date;
  completedAt: Date;
  durationSeconds: number;
  exerciseCount: number;
  completedSetCount: number;
  totalSetCount: number;
}

/**
 * SQLite data-access class for live & completed workout sessions.
 */
export class WorkoutSessionRepository {
  // Get a specific workout session by its ID, including exercises and sets.
  // Used by both Active Workout (live/resume) and Workout History detail screen.
  async getSessionById(
    sessionId: string,
  ): Promise<ActiveWorkoutSession | null> {
    const [sessionRow] = await localDb
      .select()
      .from(workoutSessions)
      .where(eq(workoutSessions.id, sessionId))
      .limit(1);

    if (!sessionRow) return null;

    const exerciseRows = await localDb
      .select()
      .from(workoutSessionExercises)
      .where(eq(workoutSessionExercises.sessionId, sessionRow.id))
      .orderBy(asc(workoutSessionExercises.position));

    const exerciseIds = exerciseRows.map((row) => row.id);
    const setRows = exerciseIds.length
      ? await localDb
          .select()
          .from(workoutSets)
          .where(inArray(workoutSets.sessionExerciseId, exerciseIds))
          .orderBy(asc(workoutSets.setNumber))
      : [];

    const setsByExerciseId = new Map<string, WorkoutSetInput[]>();
    for (const setRow of setRows) {
      const list = setsByExerciseId.get(setRow.sessionExerciseId) ?? [];
      list.push({
        id: setRow.id,
        setNumber: setRow.setNumber,
        weight: setRow.weight,
        reps: setRow.reps,
        isCompleted: setRow.isCompleted,
        completedAt: setRow.completedAt,
      });
      setsByExerciseId.set(setRow.sessionExerciseId, list);
    }

    return new ActiveWorkoutSession({
      id: sessionRow.id,
      userId: sessionRow.userId,
      workoutId: sessionRow.workoutId,
      workoutNameSnapshot: sessionRow.workoutNameSnapshot,
      weightUnit: sessionRow.weightUnit,
      status: sessionRow.status,
      startedAt: sessionRow.startedAt,
      completedAt: sessionRow.completedAt,
      durationSeconds: sessionRow.durationSeconds,
      exercises: exerciseRows.map((row) => ({
        id: row.id,
        exerciseId: row.exerciseId,
        exerciseNameSnapshot: row.exerciseNameSnapshot,
        position: row.position,
        targetSets: row.targetSets,
        targetRepsMin: row.targetRepsMin,
        targetRepsMax: row.targetRepsMax,
        targetWeight: row.targetWeight,
        restSeconds: row.restSeconds,
        notes: row.notes,
        sets: setsByExerciseId.get(row.id) ?? [],
      })),
    });
  }

  async getActiveSession(userId: string): Promise<ActiveWorkoutSession | null> {
    const [activeRow] = await localDb
      .select({ id: workoutSessions.id })
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.userId, userId),
          eq(workoutSessions.status, "in_progress"),
        ),
      )
      .limit(1);

    if (!activeRow) return null;
    return this.getSessionById(activeRow.id);
  }

  async getLatestCompletedSessionForWorkout(
    userId: string,
    workoutId: string,
  ): Promise<ActiveWorkoutSession | null> {
    const [latest] = await localDb
      .select({ id: workoutSessions.id })
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.userId, userId),
          eq(workoutSessions.workoutId, workoutId),
          eq(workoutSessions.status, "completed"),
        ),
      )
      .orderBy(desc(workoutSessions.completedAt))
      .limit(1);

    if (!latest) return null;
    return this.getSessionById(latest.id);
  }

  async getWorkoutRecurrenceDays(workoutId: string): Promise<number> {
    const [row] = await localDb
      .select({ recurrenceDays: workouts.recurrenceDays })
      .from(workouts)
      .where(eq(workouts.id, workoutId))
      .limit(1);

    return row?.recurrenceDays ?? 7;
  }

  async createEmptySession(params: {
    userId: string;
    weightUnit: WeightUnit;
    workoutName?: string;
  }): Promise<ActiveWorkoutSession> {
    const existingActive = await this.getActiveSession(params.userId);
    if (existingActive) {
      if (existingActive.workoutId === null) {
        return existingActive;
      }
      throw new Error(
        `You already have an active workout ("${existingActive.workoutNameSnapshot}"). Finish it before starting another.`,
      );
    }

    const now = new Date();
    const sessionId = Crypto.randomUUID();
    const workoutNameSnapshot = params.workoutName?.trim() || "Quick Workout";

    await localDb.insert(workoutSessions).values({
      id: sessionId,
      userId: params.userId,
      workoutId: null,
      workoutNameSnapshot,
      weightUnit: params.weightUnit,
      status: "in_progress",
      startedAt: now,
      completedAt: null,
      durationSeconds: null,
      createdAt: now,
      updatedAt: now,
    });

    return new ActiveWorkoutSession({
      id: sessionId,
      userId: params.userId,
      workoutId: null,
      workoutNameSnapshot,
      weightUnit: params.weightUnit,
      status: "in_progress",
      startedAt: now,
      completedAt: null,
      durationSeconds: null,
      exercises: [],
    });
  }

  async createFromTemplate(params: {
    userId: string;
    workoutId: string;
    weightUnit: WeightUnit;
  }): Promise<ActiveWorkoutSession> {
    const existingActive = await this.getActiveSession(params.userId);
    if (existingActive) {
      if (existingActive.workoutId === params.workoutId) {
        return existingActive;
      }
      throw new Error(
        `You already have an active workout ("${existingActive.workoutNameSnapshot}"). Finish it before starting another.`,
      );
    }

    const [workoutRow] = await localDb
      .select()
      .from(workouts)
      .where(
        and(
          eq(workouts.id, params.workoutId),
          eq(workouts.userId, params.userId),
        ),
      )
      .limit(1);

    if (!workoutRow) {
      throw new Error("Workout template not found.");
    }

    const templateItems = await localDb
      .select({
        templateExercise: workoutExercises,
        exerciseName: exercises.name,
      })
      .from(workoutExercises)
      .innerJoin(exercises, eq(exercises.id, workoutExercises.exerciseId))
      .where(eq(workoutExercises.workoutId, workoutRow.id))
      .orderBy(asc(workoutExercises.position));

    const now = new Date();
    const sessionId = Crypto.randomUUID();
    const previousByExerciseId = await this.getPreviousPerformance(
      params.userId,
      templateItems.map(({ templateExercise }) => templateExercise.exerciseId),
    );

    const exerciseDrafts: WorkoutSessionExerciseInput[] = templateItems.map(
      ({ templateExercise, exerciseName }, position) => {
        const sessionExerciseId = Crypto.randomUUID();
        const previousSets =
          previousByExerciseId[templateExercise.exerciseId] ?? [];
        const sets: WorkoutSetInput[] = Array.from(
          { length: templateExercise.targetSets },
          (_, index) => {
            const setNumber = index + 1;
            const prevSet = previousSets.find(
              (item) => item.setNumber === setNumber,
            );
            return {
              id: Crypto.randomUUID(),
              setNumber,
              weight: prevSet?.weight ?? templateExercise.targetWeight ?? null,
              reps: prevSet?.reps ?? null,
              isCompleted: false,
              completedAt: null,
            };
          },
        );

        return {
          id: sessionExerciseId,
          exerciseId: templateExercise.exerciseId,
          exerciseNameSnapshot: exerciseName,
          position,
          targetSets: templateExercise.targetSets,
          targetRepsMin: templateExercise.targetRepsMin,
          targetRepsMax: templateExercise.targetRepsMax,
          targetWeight: templateExercise.targetWeight ?? null,
          restSeconds: templateExercise.restSeconds,
          notes: templateExercise.notes ?? null,
          sets,
        };
      },
    );

    await localDb.transaction(async (tx) => {
      await tx.insert(workoutSessions).values({
        id: sessionId,
        userId: params.userId,
        workoutId: workoutRow.id,
        workoutNameSnapshot: workoutRow.name,
        weightUnit: params.weightUnit,
        status: "in_progress",
        startedAt: now,
        completedAt: null,
        durationSeconds: null,
        createdAt: now,
        updatedAt: now,
      });

      if (exerciseDrafts.length > 0) {
        await tx.insert(workoutSessionExercises).values(
          exerciseDrafts.map((exercise) => ({
            id: exercise.id,
            sessionId,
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

        const allSets = exerciseDrafts.flatMap((exercise) =>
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
    });

    return new ActiveWorkoutSession({
      id: sessionId,
      userId: params.userId,
      workoutId: workoutRow.id,
      workoutNameSnapshot: workoutRow.name,
      weightUnit: params.weightUnit,
      status: "in_progress",
      startedAt: now,
      completedAt: null,
      durationSeconds: null,
      exercises: exerciseDrafts,
    });
  }

  async persistSetUpdate(set: WorkoutSetInput): Promise<void> {
    await localDb
      .update(workoutSets)
      .set({
        weight: set.weight,
        reps: set.reps,
        isCompleted: set.isCompleted,
        completedAt: set.completedAt ?? null,
        updatedAt: new Date(),
      })
      .where(eq(workoutSets.id, set.id));
  }

  async insertSet(
    sessionExerciseId: string,
    set: WorkoutSetInput,
  ): Promise<void> {
    const now = new Date();
    await localDb.insert(workoutSets).values({
      id: set.id,
      sessionExerciseId,
      setNumber: set.setNumber,
      weight: set.weight,
      reps: set.reps,
      isCompleted: set.isCompleted,
      completedAt: set.completedAt ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  async deleteSetAndRenumber(
    setId: string,
    remainingSets: WorkoutSetInput[],
  ): Promise<void> {
    const now = new Date();
    await localDb.transaction(async (tx) => {
      await tx.delete(workoutSets).where(eq(workoutSets.id, setId));

      for (const set of remainingSets) {
        await tx
          .update(workoutSets)
          .set({ setNumber: set.setNumber, updatedAt: now })
          .where(eq(workoutSets.id, set.id));
      }
    });
  }

  async insertSessionExercise(
    sessionId: string,
    exercise: WorkoutSessionExerciseInput,
  ): Promise<void> {
    const now = new Date();
    await localDb.transaction(async (tx) => {
      await tx.insert(workoutSessionExercises).values({
        id: exercise.id,
        sessionId,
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
      });

      if (exercise.sets.length > 0) {
        await tx.insert(workoutSets).values(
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
      }
    });
  }

  async deleteSessionExerciseAndRenumber(
    sessionExerciseId: string,
    remainingExercises: WorkoutSessionExerciseInput[],
  ): Promise<void> {
    const now = new Date();
    await localDb.transaction(async (tx) => {
      await tx
        .delete(workoutSessionExercises)
        .where(eq(workoutSessionExercises.id, sessionExerciseId));

      for (const exercise of remainingExercises) {
        await tx
          .update(workoutSessionExercises)
          .set({ position: exercise.position, updatedAt: now })
          .where(eq(workoutSessionExercises.id, exercise.id));
      }
    });
  }

  async updateExerciseNotes(
    sessionExerciseId: string,
    notes: string | null,
  ): Promise<void> {
    const now = new Date();

    await localDb.transaction(async (tx) => {
      const updated = await tx
        .update(workoutSessionExercises)
        .set({ notes, updatedAt: now })
        .where(eq(workoutSessionExercises.id, sessionExerciseId))
        .returning({
          sessionId: workoutSessionExercises.sessionId,
          exerciseId: workoutSessionExercises.exerciseId,
        })
        .get();

      if (!updated) return;

      const [sessionRow] = await tx
        .select({ workoutId: workoutSessions.workoutId })
        .from(workoutSessions)
        .where(eq(workoutSessions.id, updated.sessionId))
        .limit(1);

      if (sessionRow?.workoutId) {
        await tx
          .update(workoutExercises)
          .set({ notes, updatedAt: now })
          .where(
            and(
              eq(workoutExercises.workoutId, sessionRow.workoutId),
              eq(workoutExercises.exerciseId, updated.exerciseId),
            ),
          );
      }
    });
  }

  async finishSession(
    session: ActiveWorkoutSession,
    result: FinishSessionResult,
  ): Promise<void> {
    const now = new Date();
    const syncPayload = session.toSyncPayload();

    await localDb.transaction(async (tx) => {
      await tx
        .update(workoutSessions)
        .set({
          status: "completed",
          completedAt: result.completedAt,
          durationSeconds: result.durationSeconds,
          updatedAt: now,
        })
        .where(eq(workoutSessions.id, session.id));

      if (session.workoutId) {
        await tx
          .update(workouts)
          .set({
            nextSessionDate: result.nextSessionDate,
            updatedAt: now,
          })
          .where(eq(workouts.id, session.workoutId));
      }

      await syncQueueRepository.enqueue(
        {
          userId: session.userId,
          entity: "workout_session",
          operation: "create",
          entityId: session.id,
          payload: syncPayload,
        },
        tx,
      );
    });
  }

  async reopenSession(session: ActiveWorkoutSession): Promise<void> {
    const snapshot = session.getSnapshot();
    await localDb
      .update(workoutSessions)
      .set({
        status: "in_progress",
        startedAt: snapshot.startedAt,
        completedAt: null,
        durationSeconds: null,
        updatedAt: new Date(),
      })
      .where(eq(workoutSessions.id, session.id));
  }

  async discardInProgressSession(sessionId: string): Promise<void> {
    await localDb
      .delete(workoutSessions)
      .where(
        and(
          eq(workoutSessions.id, sessionId),
          eq(workoutSessions.status, "in_progress"),
        ),
      );
  }

  async getPreviousPerformance(
    userId: string,
    exerciseIds: string[],
    excludeSessionId?: string,
  ): Promise<Record<string, PreviousSetPerformance[]>> {
    if (exerciseIds.length === 0) return {};

    const sessionConditions = [
      eq(workoutSessions.userId, userId),
      eq(workoutSessions.status, "completed"),
      inArray(workoutSessionExercises.exerciseId, exerciseIds),
    ];
    if (excludeSessionId) {
      sessionConditions.push(ne(workoutSessions.id, excludeSessionId));
    }

    const rows = await localDb
      .select({
        exerciseId: workoutSessionExercises.exerciseId,
        weightUnit: workoutSessions.weightUnit,
        setNumber: workoutSets.setNumber,
        weight: workoutSets.weight,
        reps: workoutSets.reps,
      })
      .from(workoutSets)
      .innerJoin(
        workoutSessionExercises,
        eq(workoutSessionExercises.id, workoutSets.sessionExerciseId),
      )
      .innerJoin(
        workoutSessions,
        eq(workoutSessions.id, workoutSessionExercises.sessionId),
      )
      .where(and(...sessionConditions, eq(workoutSets.isCompleted, true)))
      .orderBy(desc(workoutSessions.completedAt), asc(workoutSets.setNumber));

    const seenSetKeys = new Set<string>();
    const result: Record<string, PreviousSetPerformance[]> = {};

    for (const row of rows) {
      const key = `${row.exerciseId}:${row.setNumber}`;
      if (seenSetKeys.has(key)) continue;
      seenSetKeys.add(key);

      const list = result[row.exerciseId] ?? [];
      list.push({
        setNumber: row.setNumber,
        weight: row.weight,
        reps: row.reps,
        weightUnit: row.weightUnit,
      });
      result[row.exerciseId] = list;
    }

    return result;
  }

  // Used by the Workout History feature to render completed session summary cards.
  async getCompletedSessions(
    userId: string,
  ): Promise<CompletedSessionSummary[]> {
    const sessionRows = await localDb
      .select()
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.userId, userId),
          eq(workoutSessions.status, "completed"),
        ),
      )
      .orderBy(desc(workoutSessions.completedAt));

    if (sessionRows.length === 0) return [];

    const sessionIds = sessionRows.map((row) => row.id);
    const exerciseRows = await localDb
      .select({
        id: workoutSessionExercises.id,
        sessionId: workoutSessionExercises.sessionId,
      })
      .from(workoutSessionExercises)
      .where(inArray(workoutSessionExercises.sessionId, sessionIds));

    const exerciseIds = exerciseRows.map((row) => row.id);
    const setRows = exerciseIds.length
      ? await localDb
          .select({
            sessionExerciseId: workoutSets.sessionExerciseId,
            isCompleted: workoutSets.isCompleted,
          })
          .from(workoutSets)
          .where(inArray(workoutSets.sessionExerciseId, exerciseIds))
      : [];

    const sessionIdByExerciseId = new Map<string, string>();
    const exerciseCountBySessionId = new Map<string, number>();
    for (const ex of exerciseRows) {
      sessionIdByExerciseId.set(ex.id, ex.sessionId);
      exerciseCountBySessionId.set(
        ex.sessionId,
        (exerciseCountBySessionId.get(ex.sessionId) ?? 0) + 1,
      );
    }

    const setStatsBySessionId = new Map<
      string,
      { total: number; completed: number }
    >();
    for (const setRow of setRows) {
      const sessionId = sessionIdByExerciseId.get(setRow.sessionExerciseId);
      if (!sessionId) continue;
      const stats = setStatsBySessionId.get(sessionId) ?? {
        total: 0,
        completed: 0,
      };
      stats.total += 1;
      if (setRow.isCompleted) stats.completed += 1;
      setStatsBySessionId.set(sessionId, stats);
    }

    return sessionRows.map((row) => {
      const stats = setStatsBySessionId.get(row.id) ?? {
        total: 0,
        completed: 0,
      };
      return {
        id: row.id,
        workoutId: row.workoutId,
        workoutNameSnapshot: row.workoutNameSnapshot,
        weightUnit: row.weightUnit,
        startedAt: row.startedAt,
        completedAt: row.completedAt ?? row.updatedAt,
        durationSeconds: row.durationSeconds ?? 0,
        exerciseCount: exerciseCountBySessionId.get(row.id) ?? 0,
        completedSetCount: stats.completed,
        totalSetCount: stats.total,
      };
    });
  }
}

export const workoutSessionRepository = new WorkoutSessionRepository();
