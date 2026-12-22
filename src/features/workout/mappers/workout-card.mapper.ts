// src/features/workout/mappers/workout-card.mapper.ts
import { format } from "date-fns";
import type { WorkoutWithExercises } from "@/features/workout/repositories/workout.repository";

export interface WorkoutCardViewModel {
  id: string;
  name: string;
  initial: string;
  image: string | null;
  description: string | null;
  exerciseCount: number;
  totalSets: number;
  musclesLabel: string;
  estimatedMinutes: number;
  // [ACTIVE WORKOUT] Next scheduled session date fields
  nextSessionDate: Date | null;
  nextSessionLabel: string | null;
}

export function toWorkoutCardViewModel(
  workout: WorkoutWithExercises,
): WorkoutCardViewModel {
  const totalSets = workout.items.reduce(
    (total, item) => total + item.targetSets,
    0,
  );

  const SET_DURATION_SECONDS = 45; // Average duration of a set in seconds
  const MINIMUM_WORKOUT_MINUTES = 15; // Minimum estimated workout duration in minutes

  const totalSeconds = workout.items.reduce(
    (total, item) => total + item.targetSets * (SET_DURATION_SECONDS + item.restSeconds),
    0,
  );

  const formatMuscles = (muscles: (string | null)[]) => {
    const uniqueMuscles = [
      ...new Set(muscles.filter((muscle): muscle is string => Boolean(muscle))),
    ];

    return uniqueMuscles.length > 0
      ? uniqueMuscles
          .slice(0, 3)
          .map((muscle) => muscle.charAt(0).toUpperCase() + muscle.slice(1))
          .join(" · ")
      : "Full Body";
  };

  return {
    id: workout.id,
    name: workout.name,
    initial: workout.name.trim().charAt(0).toUpperCase() || "W",
    image: workout.image ?? workout.imageLocalUri ?? null,
    description: workout.description,
    exerciseCount: workout.items.length,
    totalSets,
    musclesLabel: formatMuscles(
      workout.items.map((item) => item.primaryMuscle),
    ),
    estimatedMinutes: Math.max(
      MINIMUM_WORKOUT_MINUTES,
      Math.round(totalSeconds / 60),
    ),
    // [ACTIVE WORKOUT] Next scheduled session date computed on completion
    nextSessionDate: workout.nextSessionDate ?? null,
    nextSessionLabel: workout.nextSessionDate
      ? `Next: ${format(workout.nextSessionDate, "dd MMM")}`
      : null,
  };
}