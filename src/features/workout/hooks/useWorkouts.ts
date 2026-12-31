// src/features/workout/hooks/useWorkouts.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { workoutService } from "../services/workout.service";

export function useWorkouts(userId: string) {
  return useQuery({
    queryKey: ["workouts", userId],
    queryFn: () => workoutService.getUserWorkouts(userId),
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });
}

export function useWorkout(workoutId?: string) {
  return useQuery({
    queryKey: ["workout", workoutId],
    queryFn: () => workoutService.getWorkoutById(workoutId!),
    enabled: Boolean(workoutId),
    staleTime: 1000 * 60 * 5,
  });
}

export function useRehydrateWorkouts(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => workoutService.rehydrateWorkoutsFromServer(userId),
    onSuccess: async (didSync) => {
      if (didSync) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["workouts", userId] }),
          queryClient.invalidateQueries({ queryKey: ["workout"] }),
        ]);
      }
    },
  });
}
