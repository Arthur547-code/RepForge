// src/app/api/sessions/index+api.ts

import { and, eq } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { remoteDb } from "@/db/server";
import {
  workouts,
  workoutSessionExercises,
  workoutSessions,
  workoutSets,
} from "@/db/server/schema/workout-schema";
import { workoutSessionSyncSchema } from "@/features/active-workout/schema/active-workout.schema";
import { auth } from "@/lib/auth/auth";

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = workoutSessionSyncSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: "Validation failed", details: parsed.error.message },
        { status: 400 },
      );
    }

    const payload = parsed.data;
    const now = new Date();

    // 1. Ownership check BEFORE touching session or its child rows
    const existing = await remoteDb
      .select({ userId: workoutSessions.userId })
      .from(workoutSessions)
      .where(eq(workoutSessions.id, payload.id))
      .limit(1);

    if (existing.length > 0 && existing[0].userId !== session.user.id) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    // 2. Check template existence & ownership if workoutId is present
    let ownedWorkout: { id: string; recurrenceDays: number } | null = null;
    if (payload.workoutId) {
      const [workoutRow] = await remoteDb
        .select({
          id: workouts.id,
          userId: workouts.userId,
          recurrenceDays: workouts.recurrenceDays,
        })
        .from(workouts)
        .where(eq(workouts.id, payload.workoutId))
        .limit(1);

      if (!workoutRow) {
        return Response.json(
          { error: "Workout template not found" },
          { status: 404 },
        );
      }

      if (workoutRow.userId !== session.user.id) {
        return Response.json({ error: "Forbidden" }, { status: 403 });
      }

      ownedWorkout = {
        id: workoutRow.id,
        recurrenceDays: workoutRow.recurrenceDays,
      };
    }

    // 3. Prepare atomic batch queries (neon-http executes batch in a single transaction)
    const upsertSession = remoteDb
      .insert(workoutSessions)
      .values({
        id: payload.id,
        userId: session.user.id,
        workoutId: ownedWorkout ? ownedWorkout.id : null,
        workoutNameSnapshot: payload.workoutNameSnapshot,
        weightUnit: payload.weightUnit,
        status: payload.status,
        startedAt: payload.startedAt,
        completedAt: payload.completedAt,
        durationSeconds: payload.durationSeconds,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: workoutSessions.id,
        set: {
          workoutNameSnapshot: payload.workoutNameSnapshot,
          weightUnit: payload.weightUnit,
          status: payload.status,
          startedAt: payload.startedAt,
          completedAt: payload.completedAt,
          durationSeconds: payload.durationSeconds,
          updatedAt: now,
        },
      });

    const deleteSessionExercises = remoteDb
      .delete(workoutSessionExercises)
      .where(eq(workoutSessionExercises.sessionId, payload.id));

    const batchQueries: [BatchItem<"pg">, ...BatchItem<"pg">[]] = [
      upsertSession,
      deleteSessionExercises,
    ];

    if (payload.exercises.length > 0) {
      const insertExercises = remoteDb.insert(workoutSessionExercises).values(
        payload.exercises.map((exercise) => ({
          id: exercise.id,
          sessionId: payload.id,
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
      batchQueries.push(insertExercises);

      const allSets = payload.exercises.flatMap((exercise) =>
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
        batchQueries.push(remoteDb.insert(workoutSets).values(allSets));
      }
    }

    if (
      ownedWorkout &&
      payload.status === "completed" &&
      payload.completedAt !== null
    ) {
      const nextSessionDate = new Date(payload.completedAt);
      nextSessionDate.setDate(
        nextSessionDate.getDate() + Math.max(1, ownedWorkout.recurrenceDays),
      );

      batchQueries.push(
        remoteDb
          .update(workouts)
          .set({ nextSessionDate, updatedAt: now })
          .where(
            and(
              eq(workouts.id, ownedWorkout.id),
              eq(workouts.userId, session.user.id),
            ),
          ),
      );
    }

    await remoteDb.batch(batchQueries);

    return Response.json({ success: true });
  } catch (error) {
    console.error("[API_SESSION_SYNC_ERROR]", error);
    return Response.json(
      { error: "Internal Server Error persisting workout session" },
      { status: 500 },
    );
  }
}
