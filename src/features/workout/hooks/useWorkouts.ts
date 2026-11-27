// src/features/workout/hooks/useWorkouts.ts
import { useQuery } from "@tanstack/react-query";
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
