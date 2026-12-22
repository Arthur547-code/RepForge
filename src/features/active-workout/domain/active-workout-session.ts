// src/features/active-workout/domain/active-workout-session.ts

import * as Crypto from "expo-crypto";
import {
  addSessionExerciseSchema,
  updateExerciseNotesSchema,
  updateSetInputSchema,
  type AddSessionExerciseInput,
  type SessionStatus,
  type UpdateExerciseNotesInput,
  type UpdateSetInput,
  type WeightUnit,
  type WorkoutSessionExerciseInput,
  type WorkoutSessionSyncInput,
  type WorkoutSetInput,
} from "../schema/active-workout.schema";

export interface ActiveWorkoutSessionState {
  id: string;
  userId: string;
  workoutId: string | null;
  workoutNameSnapshot: string;
  weightUnit: WeightUnit;
  status: SessionStatus;
  startedAt: Date;
  completedAt: Date | null;
  durationSeconds: number | null;
  exercises: WorkoutSessionExerciseInput[];
}

export interface FinishSessionResult {
  completedAt: Date;
  durationSeconds: number;
  nextSessionDate: Date;
}

/**
 * Domain aggregate encapsulating live workout rules:
 * set locking on completion, dynamic set/exercise edits, finish & same-day resume.
 */
export class ActiveWorkoutSession {
  readonly id: string;
  readonly userId: string;
  readonly workoutId: string | null;
  readonly workoutNameSnapshot: string;
  readonly weightUnit: WeightUnit;

  private startedAt: Date;
  private status: SessionStatus;
  private completedAt: Date | null;
  private durationSeconds: number | null;
  private exercises: WorkoutSessionExerciseInput[];

  constructor(initial: ActiveWorkoutSessionState) {
    this.id = initial.id;
    this.userId = initial.userId;
    this.workoutId = initial.workoutId;
    this.workoutNameSnapshot = initial.workoutNameSnapshot;
    this.weightUnit = initial.weightUnit;
    this.status = initial.status;
    this.startedAt = new Date(initial.startedAt);
    this.completedAt = initial.completedAt
      ? new Date(initial.completedAt)
      : null;
    this.durationSeconds = initial.durationSeconds;
    this.exercises = initial.exercises
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((exercise) => ({
        ...exercise,
        sets: exercise.sets
          .slice()
          .sort((a, b) => a.setNumber - b.setNumber)
          .map((set) => ({ ...set })),
      }));
  }

  getStatus(): SessionStatus {
    return this.status;
  }

  getElapsedSeconds(now = new Date()): number {
    if (this.status === "completed" && this.durationSeconds !== null) {
      return this.durationSeconds;
    }
    return Math.max(
      0,
      Math.floor((now.getTime() - this.startedAt.getTime()) / 1000),
    );
  }

  // getSnapshot() = "Mujhe app/UI ke liye poora safe state do (with userId)."
  getSnapshot(): ActiveWorkoutSessionState {
    return {
      id: this.id,
      userId: this.userId,
      workoutId: this.workoutId,
      workoutNameSnapshot: this.workoutNameSnapshot,
      weightUnit: this.weightUnit,
      status: this.status,
      startedAt: new Date(this.startedAt),
      completedAt: this.completedAt ? new Date(this.completedAt) : null,
      durationSeconds: this.durationSeconds,
      exercises: this.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({ ...set })),
      })),
    };
  }

  // toSyncPayload() = "Mujhe server par bhejne ke liye clean API payload do (without userId)."
  toSyncPayload(): WorkoutSessionSyncInput {
    const snapshot = this.getSnapshot();
    return {
      id: snapshot.id,
      workoutId: snapshot.workoutId,
      workoutNameSnapshot: snapshot.workoutNameSnapshot,
      weightUnit: snapshot.weightUnit,
      status: snapshot.status,
      startedAt: snapshot.startedAt,
      completedAt: snapshot.completedAt,
      durationSeconds: snapshot.durationSeconds,
      exercises: snapshot.exercises,
    };
  }

  toggleSetDone(
    setId: string,
    now = new Date(),
    pendingInput?: UpdateSetInput,
  ): { set: WorkoutSetInput; exerciseRestSeconds: number } {
    this.assertInProgress();

    for (const exercise of this.exercises) {
      const target = exercise.sets.find((set) => set.id === setId);
      if (!target) continue;

      if (!target.isCompleted) {
        if (pendingInput) {
          const parsed = updateSetInputSchema.parse(pendingInput);
          if (parsed.weight !== undefined) target.weight = parsed.weight;
          if (parsed.reps !== undefined) target.reps = parsed.reps;
        }

        if (
          target.weight === null ||
          target.reps === null ||
          target.reps <= 0
        ) {
          throw new Error(
            "Enter both weight and reps before marking this set done.",
          );
        }
      }

      target.isCompleted = !target.isCompleted;
      target.completedAt = target.isCompleted ? now : null;

      return {
        set: { ...target },
        exerciseRestSeconds: exercise.restSeconds,
      };
    }

    throw new Error(`Set ${setId} was not found in session ${this.id}`);
  }

  updateSet(setId: string, rawInput: UpdateSetInput): WorkoutSetInput {
    this.assertInProgress();
    const input = updateSetInputSchema.parse(rawInput);

    for (const exercise of this.exercises) {
      const target = exercise.sets.find((set) => set.id === setId);
      if (!target) continue;

      if (target.isCompleted) {
        throw new Error(
          "Cannot edit weight or reps of a completed set. Uncheck it first.",
        );
      }

      if (input.weight !== undefined) {
        target.weight = input.weight;
      }
      if (input.reps !== undefined) {
        target.reps = input.reps;
      }

      return { ...target };
    }

    throw new Error(`Set ${setId} was not found in session ${this.id}`);
  }

  addSet(
    sessionExerciseId: string,
    defaults?: { weight?: number | null; reps?: number | null },
  ): WorkoutSetInput {
    this.assertInProgress();

    const exercise = this.exercises.find(
      (item) => item.id === sessionExerciseId,
    );
    if (!exercise) {
      throw new Error(
        `Session exercise ${sessionExerciseId} was not found in session ${this.id}`,
      );
    }

    const newSet: WorkoutSetInput = {
      id: Crypto.randomUUID(),
      setNumber: exercise.sets.length + 1,
      weight: defaults?.weight ?? null,
      reps: defaults?.reps ?? null,
      isCompleted: false,
      completedAt: null,
    };

    exercise.sets.push(newSet);
    return { ...newSet };
  }

  removeSet(setId: string): {
    sessionExerciseId: string;
    remainingSets: WorkoutSetInput[];
  } {
    this.assertInProgress();

    for (const exercise of this.exercises) {
      const index = exercise.sets.findIndex((set) => set.id === setId);
      if (index === -1) continue;

      if (exercise.sets.length <= 1) {
        throw new Error("An exercise must have at least one set.");
      }

      exercise.sets.splice(index, 1);
      exercise.sets.forEach((set, idx) => {
        set.setNumber = idx + 1;
      });

      return {
        sessionExerciseId: exercise.id,
        remainingSets: exercise.sets.map((set) => ({ ...set })),
      };
    }

    throw new Error(`Set ${setId} was not found in session ${this.id}`);
  }

  addExercise(
    rawInput: AddSessionExerciseInput,
    previousSets: {
      setNumber: number;
      weight: number | null;
      reps: number | null;
    }[] = [],
  ): WorkoutSessionExerciseInput {
    this.assertInProgress();
    const input = addSessionExerciseSchema.parse(rawInput);

    const sessionExerciseId = Crypto.randomUUID();
    const sets: WorkoutSetInput[] = Array.from(
      { length: input.targetSets },
      (_, index) => {
        const setNumber = index + 1;
        const prev = previousSets.find((item) => item.setNumber === setNumber);
        return {
          id: Crypto.randomUUID(),
          setNumber,
          weight: prev?.weight ?? input.targetWeight ?? null,
          reps: prev?.reps ?? null,
          isCompleted: false,
          completedAt: null,
        };
      },
    );

    const newExercise: WorkoutSessionExerciseInput = {
      id: sessionExerciseId,
      exerciseId: input.exerciseId,
      exerciseNameSnapshot: input.exerciseNameSnapshot,
      position: this.exercises.length,
      targetSets: input.targetSets,
      targetRepsMin: input.targetRepsMin,
      targetRepsMax: input.targetRepsMax,
      targetWeight: input.targetWeight ?? null,
      restSeconds: input.restSeconds,
      notes: null,
      sets,
    };

    this.exercises.push(newExercise);
    return {
      ...newExercise,
      sets: newExercise.sets.map((set) => ({ ...set })),
    };
  }

  removeExercise(sessionExerciseId: string): WorkoutSessionExerciseInput[] {
    this.assertInProgress();

    const index = this.exercises.findIndex(
      (exercise) => exercise.id === sessionExerciseId,
    );
    if (index === -1) {
      throw new Error(
        `Session exercise ${sessionExerciseId} was not found in session ${this.id}`,
      );
    }

    this.exercises.splice(index, 1);
    this.exercises.forEach((exercise, idx) => {
      exercise.position = idx;
    });

    return this.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set })),
    }));
  }

  updateExerciseNotes(
    sessionExerciseId: string,
    rawInput: UpdateExerciseNotesInput,
  ): string | null {
    this.assertInProgress();
    const input = updateExerciseNotesSchema.parse(rawInput);

    const exercise = this.exercises.find(
      (item) => item.id === sessionExerciseId,
    );
    if (!exercise) {
      throw new Error(
        `Session exercise ${sessionExerciseId} was not found in session ${this.id}`,
      );
    }

    exercise.notes = input.notes && input.notes.length > 0 ? input.notes : null;
    return exercise.notes;
  }

  finish(recurrenceDays = 7, now = new Date()): FinishSessionResult {
    this.assertInProgress();

    const hasCompletedSet = this.exercises.some((exercise) =>
      exercise.sets.some((set) => set.isCompleted),
    );
    if (!hasCompletedSet) {
      throw new Error(
        "Complete at least one set before finishing your workout.",
      );
    }

    const durationSeconds = this.getElapsedSeconds(now);
    const nextSessionDate = new Date(now);
    nextSessionDate.setDate(
      nextSessionDate.getDate() + Math.max(1, recurrenceDays),
    );

    this.status = "completed";
    this.completedAt = new Date(now);
    this.durationSeconds = durationSeconds;

    return {
      completedAt: new Date(now),
      durationSeconds,
      nextSessionDate,
    };
  }

  reopenSameDay(now = new Date()): void {
    if (this.status === "in_progress") return;

    if (!ActiveWorkoutSession.canResumeSameDay(this.completedAt, now)) {
      throw new Error("Only workouts completed today can be resumed.");
    }

    const previousDurationSeconds = this.durationSeconds ?? 0;
    this.startedAt = new Date(now.getTime() - previousDurationSeconds * 1000);
    this.status = "in_progress";
    this.completedAt = null;
    this.durationSeconds = null;
  }

  static canResumeSameDay(completedAt: Date | null, now = new Date()): boolean {
    if (!completedAt) return false;

    return (
      completedAt.getFullYear() === now.getFullYear() &&
      completedAt.getMonth() === now.getMonth() &&
      completedAt.getDate() === now.getDate()
    );
  }

  private assertInProgress(): void {
    if (this.status !== "in_progress") {
      throw new Error("Completed sessions are read-only unless resumed today.");
    }
  }
}
