// src/features/active-workout/services/active-workout.service.ts

import { profileService } from "@/features/profile/services/profile.service";
import { syncTrigger } from "@/sync/sync-trigger";
import type { ActiveWorkoutSession } from "../domain/active-workout-session";
import {
  workoutSessionRepository,
  type CompletedSessionSummary,
  type PreviousSetPerformance,
  type WorkoutSessionRepository,
} from "../repositories/workout-session.repository";
import type {
  AddSessionExerciseInput,
  UpdateExerciseNotesInput,
  UpdateSetInput,
  WorkoutSessionExerciseInput,
  WorkoutSetInput,
} from "../schema/active-workout.schema";

/**
 * Application service coordinating ActiveWorkoutSession domain rules,
 * SQLite persistence, and background sync triggers.
 */
export class ActiveWorkoutService {
  constructor(
    private readonly repository: WorkoutSessionRepository = workoutSessionRepository,
  ) {}

  // For: starting a new workout session from a template, we need to know the user's preferred weight unit.
  async startWorkout(
    userId: string,
    workoutId: string,
  ): Promise<ActiveWorkoutSession> {
    const profile = await profileService.getByUserId(userId);
    const weightUnit = profile?.weightUnit ?? "kg";

    return this.repository.createFromTemplate({
      userId,
      workoutId,
      weightUnit,
    });
  }

  async startEmptyWorkout(
    userId: string,
    workoutName?: string,
  ): Promise<ActiveWorkoutSession> {
    const profile = await profileService.getByUserId(userId);
    const weightUnit = profile?.weightUnit ?? "kg";

    return this.repository.createEmptySession({
      userId,
      weightUnit,
      workoutName,
    });
  }

  // For: retrieving the currently active workout session for a user, if any.
  async getActiveSession(userId: string): Promise<ActiveWorkoutSession | null> {
    return this.repository.getActiveSession(userId);
  }

  // For: retrieving a specific workout session by its ID, regardless of its status.
  // Used by both Active Workout and Workout History detail screen.
  async getSessionById(
    sessionId: string,
  ): Promise<ActiveWorkoutSession | null> {
    return this.repository.getSessionById(sessionId);
  }

  // For: retrieving the latest completed session for a specific workout.
  async getLatestCompletedSessionForWorkout(
    userId: string,
    workoutId: string,
  ): Promise<ActiveWorkoutSession | null> {
    return this.repository.getLatestCompletedSessionForWorkout(
      userId,
      workoutId,
    );
  }

  // For: retrieving the previous performance data for a set of exercises, optionally excluding a specific session.
  async getPreviousPerformance(
    userId: string,
    exerciseIds: string[],
    excludeSessionId?: string,
  ): Promise<Record<string, PreviousSetPerformance[]>> {
    return this.repository.getPreviousPerformance(
      userId,
      exerciseIds,
      excludeSessionId,
    );
  }

  // For: retrieving the workout history for a user.
  // Used by the Workout History feature to fetch completed session summaries.
  async getWorkoutHistory(userId: string): Promise<CompletedSessionSummary[]> {
    return this.repository.getCompletedSessions(userId);
  }

  // This method updates the session state and persists the change to the repository.
  async toggleSetDone(
    sessionId: string,
    setId: string,
    pendingInput?: UpdateSetInput,
  ): Promise<{
    session: ActiveWorkoutSession;
    set: WorkoutSetInput;
    exerciseRestSeconds: number;
  }> {
    const session = await this.requireSession(sessionId);
    const { set, exerciseRestSeconds } = session.toggleSetDone(
      setId,
      new Date(),
      pendingInput,
    );
    await this.repository.persistSetUpdate(set);
    return { session, set, exerciseRestSeconds };
  }

  async updateSet(
    sessionId: string,
    setId: string,
    input: UpdateSetInput,
  ): Promise<{ session: ActiveWorkoutSession; set: WorkoutSetInput }> {
    const session = await this.requireSession(sessionId);
    const set = session.updateSet(setId, input);
    await this.repository.persistSetUpdate(set);
    return { session, set };
  }

  async addSet(
    sessionId: string,
    sessionExerciseId: string,
  ): Promise<{ session: ActiveWorkoutSession; set: WorkoutSetInput }> {
    const session = await this.requireSession(sessionId);
    const snapshot = session.getSnapshot();
    const targetExercise = snapshot.exercises.find(
      (item) => item.id === sessionExerciseId,
    );

    let defaults: { weight?: number | null; reps?: number | null } | undefined;
    if (targetExercise) {
      const previousMap = await this.repository.getPreviousPerformance(
        session.userId,
        [targetExercise.exerciseId],
        session.id,
      );
      const prevSets = previousMap[targetExercise.exerciseId] ?? [];
      const nextSetNumber = targetExercise.sets.length + 1;
      const matchingPrev = prevSets.find(
        (item) => item.setNumber === nextSetNumber,
      );

      if (matchingPrev) {
        defaults = {
          weight: matchingPrev.weight,
          reps: matchingPrev.reps,
        };
      }
    }

    const set = session.addSet(sessionExerciseId, defaults);
    await this.repository.insertSet(sessionExerciseId, set);
    return { session, set };
  }

  async removeSet(
    sessionId: string,
    setId: string,
  ): Promise<ActiveWorkoutSession> {
    const session = await this.requireSession(sessionId);
    const { remainingSets } = session.removeSet(setId);
    await this.repository.deleteSetAndRenumber(setId, remainingSets);
    return session;
  }

  async addExercise(
    sessionId: string,
    input: AddSessionExerciseInput,
  ): Promise<{
    session: ActiveWorkoutSession;
    exercise: WorkoutSessionExerciseInput;
  }> {
    const session = await this.requireSession(sessionId);
    const previousMap = await this.repository.getPreviousPerformance(
      session.userId,
      [input.exerciseId],
      session.id,
    );
    const exercise = session.addExercise(
      input,
      previousMap[input.exerciseId] ?? [],
    );
    await this.repository.insertSessionExercise(sessionId, exercise);
    return { session, exercise };
  }

  async removeExercise(
    sessionId: string,
    sessionExerciseId: string,
  ): Promise<ActiveWorkoutSession> {
    const session = await this.requireSession(sessionId);
    const remainingExercises = session.removeExercise(sessionExerciseId);
    await this.repository.deleteSessionExerciseAndRenumber(
      sessionExerciseId,
      remainingExercises,
    );
    return session;
  }

  async updateExerciseNotes(
    sessionId: string,
    sessionExerciseId: string,
    input: UpdateExerciseNotesInput,
  ): Promise<{ session: ActiveWorkoutSession; notes: string | null }> {
    const session = await this.requireSession(sessionId);
    const notes = session.updateExerciseNotes(sessionExerciseId, input);
    await this.repository.updateExerciseNotes(sessionExerciseId, notes);
    return { session, notes };
  }

  async finishWorkout(sessionId: string): Promise<ActiveWorkoutSession> {
    const session = await this.requireSession(sessionId);
    const recurrenceDays = session.workoutId
      ? await this.repository.getWorkoutRecurrenceDays(session.workoutId)
      : 7;

    const result = session.finish(recurrenceDays);
    await this.repository.finishSession(session, result);
    syncTrigger.requestSync();

    return session;
  }

  async discardWorkout(sessionId: string): Promise<void> {
    await this.repository.discardInProgressSession(sessionId);
  }

  async resumeSameDayWorkout(
    userId: string,
    sessionId: string,
  ): Promise<ActiveWorkoutSession> {
    const existingActive = await this.repository.getActiveSession(userId);
    if (existingActive && existingActive.id !== sessionId) {
      throw new Error(
        `You already have an active workout ("${existingActive.workoutNameSnapshot}"). Finish it before resuming another.`,
      );
    }

    const session = await this.requireSession(sessionId);
    if (session.userId !== userId) {
      throw new Error("Unauthorized session access.");
    }

    session.reopenSameDay();
    await this.repository.reopenSession(session);
    return session;
  }

  private async requireSession(
    sessionId: string,
  ): Promise<ActiveWorkoutSession> {
    const session = await this.repository.getSessionById(sessionId);
    if (!session) {
      throw new Error(`Workout session ${sessionId} not found.`);
    }
    return session;
  }
}

export const activeWorkoutService = new ActiveWorkoutService();
