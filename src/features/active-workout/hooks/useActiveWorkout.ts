// src/features/active-workout/hooks/useActiveWorkout.ts

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ActiveWorkoutSession,
  type ActiveWorkoutSessionState,
} from "../domain/active-workout-session";
import type {
  AddSessionExerciseInput,
  UpdateSetInput,
} from "../schema/active-workout.schema";
import { activeWorkoutService } from "../services/active-workout.service";

export const activeWorkoutKeys = {
  active: (userId: string) => ["active-workout", "active", userId] as const,
  session: (sessionId: string) =>
    ["active-workout", "session", sessionId] as const,
  latestCompleted: (userId: string, workoutId: string) =>
    ["active-workout", "latest-completed", userId, workoutId] as const,
  previousPerformance: (
    userId: string,
    exerciseIds: string[],
    excludeSessionId?: string,
  ) =>
    [
      "active-workout",
      "previous",
      userId,
      excludeSessionId ?? "",
      ...exerciseIds,
    ] as const,
  history: (userId: string) => ["active-workout", "history", userId] as const,
};

export function useActiveSession(userId?: string) {
  return useQuery<ActiveWorkoutSessionState | null>({
    queryKey: activeWorkoutKeys.active(userId ?? ""),
    queryFn: async () => {
      const session = await activeWorkoutService.getActiveSession(userId!);
      return session ? session.getSnapshot() : null;
    },
    enabled: Boolean(userId),
  });
}

export function useWorkoutSession(sessionId?: string) {
  return useQuery<ActiveWorkoutSessionState | null>({
    queryKey: activeWorkoutKeys.session(sessionId ?? ""),
    queryFn: async () => {
      const session = await activeWorkoutService.getSessionById(sessionId!);
      return session ? session.getSnapshot() : null;
    },
    enabled: Boolean(sessionId),
  });
}

export function useLatestCompletedForWorkout(
  userId?: string,
  workoutId?: string,
) {
  return useQuery({
    queryKey: activeWorkoutKeys.latestCompleted(userId ?? "", workoutId ?? ""),
    queryFn: async () => {
      const session =
        await activeWorkoutService.getLatestCompletedSessionForWorkout(
          userId!,
          workoutId!,
        );
      if (!session) return { session: null, canResumeToday: false };
      const snapshot = session.getSnapshot();
      return {
        session: snapshot,
        canResumeToday: ActiveWorkoutSession.canResumeSameDay(
          snapshot.completedAt,
        ),
      };
    },
    enabled: Boolean(userId && workoutId),
  });
}

export function usePreviousPerformance(
  userId?: string,
  exerciseIds: string[] = [],
  excludeSessionId?: string,
) {
  return useQuery({
    queryKey: activeWorkoutKeys.previousPerformance(
      userId ?? "",
      exerciseIds,
      excludeSessionId,
    ),
    queryFn: () =>
      activeWorkoutService.getPreviousPerformance(
        userId!,
        exerciseIds,
        excludeSessionId,
      ),
    enabled: Boolean(userId) && exerciseIds.length > 0,
  });
}

export function useWorkoutHistory(userId?: string) {
  return useQuery({
    queryKey: activeWorkoutKeys.history(userId ?? ""),
    queryFn: () => activeWorkoutService.getWorkoutHistory(userId!),
    enabled: Boolean(userId),
  });
}

export function useStartWorkout(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (workoutId: string) => {
      const session = await activeWorkoutService.startWorkout(
        userId,
        workoutId,
      );
      return session.getSnapshot();
    },
    onSuccess: (snapshot) => {
      queryClient.setQueryData(activeWorkoutKeys.active(userId), snapshot);
      queryClient.setQueryData(
        activeWorkoutKeys.session(snapshot.id),
        snapshot,
      );
    },
  });
}

export function useStartEmptyWorkout(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (workoutName?: string) => {
      const session = await activeWorkoutService.startEmptyWorkout(
        userId,
        workoutName,
      );
      return session.getSnapshot();
    },
    onSuccess: (snapshot) => {
      queryClient.setQueryData(activeWorkoutKeys.active(userId), snapshot);
      queryClient.setQueryData(
        activeWorkoutKeys.session(snapshot.id),
        snapshot,
      );
    },
  });
}

export function useResumeSameDayWorkout(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      const session = await activeWorkoutService.resumeSameDayWorkout(
        userId,
        sessionId,
      );
      return session.getSnapshot();
    },
    onSuccess: (snapshot) => {
      queryClient.setQueryData(activeWorkoutKeys.active(userId), snapshot);
      queryClient.setQueryData(
        activeWorkoutKeys.session(snapshot.id),
        snapshot,
      );
      queryClient.invalidateQueries({
        queryKey: activeWorkoutKeys.history(userId),
      });
      if (snapshot.workoutId) {
        queryClient.invalidateQueries({
          queryKey: activeWorkoutKeys.latestCompleted(
            userId,
            snapshot.workoutId,
          ),
        });
      }
    },
  });
}

export function useSessionMutations(sessionId: string, userId: string) {
  const queryClient = useQueryClient();

  const syncSnapshot = (snapshot: ActiveWorkoutSessionState) => {
    queryClient.setQueryData(activeWorkoutKeys.session(sessionId), snapshot);
    queryClient.setQueryData(
      activeWorkoutKeys.active(userId),
      snapshot.status === "in_progress" ? snapshot : null,
    );
  };

  const toggleSetDone = useMutation({
    mutationFn: async (params: { setId: string; input?: UpdateSetInput }) => {
      const result = await activeWorkoutService.toggleSetDone(
        sessionId,
        params.setId,
        params.input,
      );
      return {
        snapshot: result.session.getSnapshot(),
        set: result.set,
        exerciseRestSeconds: result.exerciseRestSeconds,
      };
    },
    onSuccess: ({ snapshot }) => syncSnapshot(snapshot),
  });

  const updateSet = useMutation({
    mutationFn: async (params: { setId: string; input: UpdateSetInput }) => {
      const result = await activeWorkoutService.updateSet(
        sessionId,
        params.setId,
        params.input,
      );
      return result.session.getSnapshot();
    },
    onSuccess: syncSnapshot,
  });

  const addSet = useMutation({
    mutationFn: async (sessionExerciseId: string) => {
      const result = await activeWorkoutService.addSet(
        sessionId,
        sessionExerciseId,
      );
      return result.session.getSnapshot();
    },
    onSuccess: syncSnapshot,
  });

  const removeSet = useMutation({
    mutationFn: async (setId: string) => {
      const session = await activeWorkoutService.removeSet(sessionId, setId);
      return session.getSnapshot();
    },
    onSuccess: syncSnapshot,
  });

  const addExercise = useMutation({
    mutationFn: async (input: AddSessionExerciseInput) => {
      const result = await activeWorkoutService.addExercise(sessionId, input);
      return result.session.getSnapshot();
    },
    onSuccess: syncSnapshot,
  });

  const removeExercise = useMutation({
    mutationFn: async (sessionExerciseId: string) => {
      const session = await activeWorkoutService.removeExercise(
        sessionId,
        sessionExerciseId,
      );
      return session.getSnapshot();
    },
    onSuccess: syncSnapshot,
  });

  const updateExerciseNotes = useMutation({
    mutationFn: async (params: {
      sessionExerciseId: string;
      notes: string | null;
    }) => {
      const result = await activeWorkoutService.updateExerciseNotes(
        sessionId,
        params.sessionExerciseId,
        { notes: params.notes },
      );
      return result.session.getSnapshot();
    },
    onSuccess: syncSnapshot,
  });

  const finishWorkout = useMutation({
    mutationFn: async () => {
      const session = await activeWorkoutService.finishWorkout(sessionId);
      return session.getSnapshot();
    },
    onSuccess: (snapshot) => {
      syncSnapshot(snapshot);
      queryClient.invalidateQueries({ queryKey: ["workouts", userId] });
      queryClient.invalidateQueries({
        queryKey: activeWorkoutKeys.history(userId),
      });
      queryClient.invalidateQueries({
        queryKey: ["active-workout", "previous", userId],
      });
      if (snapshot.workoutId) {
        queryClient.invalidateQueries({
          queryKey: activeWorkoutKeys.latestCompleted(
            userId,
            snapshot.workoutId,
          ),
        });
      }
    },
  });

  const discardWorkout = useMutation({
    mutationFn: async () => {
      await activeWorkoutService.discardWorkout(sessionId);
    },
    onSuccess: () => {
      queryClient.removeQueries({
        queryKey: activeWorkoutKeys.session(sessionId),
      });
      queryClient.setQueryData(activeWorkoutKeys.active(userId), null);
    },
  });

  return {
    toggleSetDone,
    updateSet,
    addSet,
    removeSet,
    addExercise,
    removeExercise,
    updateExerciseNotes,
    finishWorkout,
    discardWorkout,
  };
}
