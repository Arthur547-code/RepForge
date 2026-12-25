// src/app/api/sessions/index+api.ts

import { and, asc, desc, eq, inArray } from "drizzle-orm";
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

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sessionRows = await remoteDb
      .select()
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.userId, session.user.id),
          eq(workoutSessions.status, "completed"),
        ),
      )
      .orderBy(desc(workoutSessions.completedAt));

    if (sessionRows.length === 0) {
      return Response.json({ sessions: [] });
    }

    const sessionIds = sessionRows.map((row) => row.id);
    const exerciseRows = await remoteDb
      .select()
      .from(workoutSessionExercises)
      .where(inArray(workoutSessionExercises.sessionId, sessionIds))
      .orderBy(asc(workoutSessionExercises.position));

    const exerciseIds = exerciseRows.map((row) => row.id);
    const setRows = exerciseIds.length
      ? await remoteDb
          .select()
          .from(workoutSets)
          .where(inArray(workoutSets.sessionExerciseId, exerciseIds))
          .orderBy(asc(workoutSets.setNumber))
      : [];

    const setsByExerciseId = new Map<string, typeof setRows>();
    for (const setRow of setRows) {
      const list = setsByExerciseId.get(setRow.sessionExerciseId) ?? [];
      list.push(setRow);
      setsByExerciseId.set(setRow.sessionExerciseId, list);
    }

    const exercisesBySessionId = new Map<
      string,
      ((typeof exerciseRows)[number] & { sets: typeof setRows })[]
    >();
    for (const exerciseRow of exerciseRows) {
      const list = exercisesBySessionId.get(exerciseRow.sessionId) ?? [];
      list.push({
        ...exerciseRow,
        sets: setsByExerciseId.get(exerciseRow.id) ?? [],
      });
      exercisesBySessionId.set(exerciseRow.sessionId, list);
    }

    const sessions = sessionRows.map((row) => ({
      id: row.id,
      workoutId: row.workoutId,
      workoutNameSnapshot: row.workoutNameSnapshot,
      weightUnit: row.weightUnit,
      status: row.status,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      durationSeconds: row.durationSeconds,
      exercises: (exercisesBySessionId.get(row.id) ?? []).map((exercise) => ({
        id: exercise.id,
        exerciseId: exercise.exerciseId,
        exerciseNameSnapshot: exercise.exerciseNameSnapshot,
        position: exercise.position,
        targetSets: exercise.targetSets,
        targetRepsMin: exercise.targetRepsMin,
        targetRepsMax: exercise.targetRepsMax,
        targetWeight: exercise.targetWeight,
        restSeconds: exercise.restSeconds,
        notes: exercise.notes,
        sets: exercise.sets.map((set) => ({
          id: set.id,
          setNumber: set.setNumber,
          weight: set.weight,
          reps: set.reps,
          isCompleted: set.isCompleted,
          completedAt: set.completedAt,
        })),
      })),
    }));

    return Response.json({ sessions });
  } catch (error) {
    console.error("[API_SESSIONS_GET_ERROR]", error);
    return Response.json(
      { error: "Failed to fetch workout history" },
      { status: 500 },
    );
  }
}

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
