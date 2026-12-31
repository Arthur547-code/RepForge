// src\app\api\workouts\index+api.ts
import { z } from "zod";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { remoteDb } from "@/db/server";
import { workouts, workoutExercises } from "@/db/server/schema/workout-schema";
import { auth } from "@/lib/auth/auth";

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workoutRows = await remoteDb
      .select()
      .from(workouts)
      .where(
        and(eq(workouts.userId, session.user.id), isNull(workouts.deletedAt)),
      )
      .orderBy(desc(workouts.createdAt));

    if (workoutRows.length === 0) {
      return Response.json({ workouts: [] });
    }

    const workoutIds = workoutRows.map((row) => row.id);
    const exerciseRows = await remoteDb
      .select()
      .from(workoutExercises)
      .where(inArray(workoutExercises.workoutId, workoutIds))
      .orderBy(asc(workoutExercises.position));

    const exercisesByWorkoutId = new Map<string, typeof exerciseRows>();
    for (const row of exerciseRows) {
      const list = exercisesByWorkoutId.get(row.workoutId) ?? [];
      list.push(row);
      exercisesByWorkoutId.set(row.workoutId, list);
    }

    const result = workoutRows.map((workout) => ({
      id: workout.id,
      name: workout.name,
      description: workout.description,
      image: workout.image,
      imagePublicId: workout.imagePublicId,
      createdAt: workout.createdAt,
      updatedAt: workout.updatedAt,
      exercises: (exercisesByWorkoutId.get(workout.id) ?? []).map((item) => ({
        id: item.id,
        exerciseId: item.exerciseId,
        position: item.position,
        targetSets: item.targetSets,
        targetRepsMin: item.targetRepsMin,
        targetRepsMax: item.targetRepsMax,
        targetWeight: item.targetWeight,
        restSeconds: item.restSeconds,
        notes: item.notes,
      })),
    }));

    return Response.json({ workouts: result });
  } catch (error) {
    console.error("[API_WORKOUTS_GET_ERROR]", error);
    return Response.json(
      { error: "Failed to fetch workouts" },
      { status: 500 },
    );
  }
}

const workoutSyncSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(100),
  description: z.string().nullable(),
  image: z.string().nullable(),
  imagePublicId: z.string().nullable(),
  exercises: z.array(
    z.object({
      id: z.uuid(),
      position: z.number().int().nonnegative(),
      targetSets: z.number().int().positive(),
      targetRepsMin: z.number().int().positive(),
      targetRepsMax: z.number().int().positive(),
      restSeconds: z.number().int().nonnegative(),
      targetWeight: z.number().nonnegative().nullable().optional(),
      notes: z.string().nullable().optional(),
    }),
  ),
});

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = workoutSyncSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: "Validation failed", details: parsed.error.message },
        { status: 400 },
      );
    }

    const workout = parsed.data;
    const now = new Date();

    // 1. Ownership check BEFORE touching workout or its exercises
    const existing = await remoteDb
      .select({ userId: workouts.userId })
      .from(workouts)
      .where(eq(workouts.id, workout.id))
      .limit(1);

    if (existing.length > 0 && existing[0].userId !== session.user.id) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    // 2. Prepare queries for atomic batch execution
    const upsertWorkout = remoteDb
      .insert(workouts)
      .values({
        id: workout.id,
        userId: session.user.id,
        name: workout.name,
        description: workout.description,
        image: workout.image,
        imagePublicId: workout.imagePublicId,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: workouts.id,
        set: {
          name: workout.name,
          description: workout.description,
          image: workout.image,
          imagePublicId: workout.imagePublicId,
          updatedAt: now,
        },
      });

    const deleteExercises = remoteDb
      .delete(workoutExercises)
      .where(eq(workoutExercises.workoutId, workout.id));

    // 3. Execute atomically via neon-http batch
    if (workout.exercises.length > 0) {
      const insertExercises = remoteDb.insert(workoutExercises).values(
        workout.exercises.map((exercise) => ({
          id: randomUUID(),
          workoutId: workout.id,
          exerciseId: exercise.id,
          position: exercise.position,
          targetSets: exercise.targetSets,
          targetRepsMin: exercise.targetRepsMin,
          targetRepsMax: exercise.targetRepsMax,
          restSeconds: exercise.restSeconds,
          targetWeight: exercise.targetWeight,
          notes: exercise.notes,
          createdAt: now,
          updatedAt: now,
        })),
      );

      await remoteDb.batch([upsertWorkout, deleteExercises, insertExercises]);
    } else {
      await remoteDb.batch([upsertWorkout, deleteExercises]);
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("[API_WORKOUT_SYNC_ERROR]", error);
    return Response.json(
      { error: "Internal Server Error persisting workout" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    if (typeof body?.id !== "string" || !body.id) {
      return Response.json({ error: "Workout id is required" }, { status: 400 });
    }

    const deleted = await remoteDb
      .update(workouts)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(eq(workouts.id, body.id), eq(workouts.userId, session.user.id)),
      )
      .returning({ id: workouts.id });

    if (deleted.length === 0) {
      return Response.json({ error: "Workout not found" }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("[API_WORKOUT_DELETE_ERROR]", error);
    return Response.json({ error: "Internal Server Error deleting workout" }, { status: 500 });
  }
}
