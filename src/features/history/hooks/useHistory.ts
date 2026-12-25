// src/features/history/hooks/useHistory.ts

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ActiveWorkoutSession } from "@/features/active-workout/domain/active-workout-session";
import {
  activeWorkoutKeys,
  useResumeSameDayWorkout,
  useWorkoutHistory,
  useWorkoutSession,
} from "@/features/active-workout/hooks/useActiveWorkout";
import { activeWorkoutService } from "@/features/active-workout/services/active-workout.service";
import { historyService } from "../services/history.service";

export function useHistoryList(userId?: string) {
  return useWorkoutHistory(userId);
}

export function useRehydrateHistory(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => historyService.rehydrateHistoryFromServer(userId),
    onSuccess: async (didSync) => {
      if (didSync) {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: activeWorkoutKeys.history(userId),
          }),
          queryClient.invalidateQueries({
            queryKey: ["active-workout", "previous", userId],
          }),
        ]);
      }
    },
  });
}

export function useHistoryDetail(sessionId?: string) {
  const query = useWorkoutSession(sessionId);
  const canResumeToday = ActiveWorkoutSession.canResumeSameDay(
    query.data?.completedAt ?? null,
  );

  return {
    ...query,
    canResumeToday,
  };
}

export function useHistoryResume(userId: string) {
  return useResumeSameDayWorkout(userId);
}

export async function fetchSessionForCopy(sessionId: string) {
  const session = await activeWorkoutService.getSessionById(sessionId);
  return session ? session.getSnapshot() : null;
}
