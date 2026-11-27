// src\features\workout\hooks\useWorkoutExercises.ts
import { useCallback, useMemo, useState } from "react";
import type { BuilderExercise } from "@/features/workout/types/workout-builder.types";

export function useWorkoutExercises(initialExercises: BuilderExercise[] = []) {
  const [exercises, setExercises] = useState<BuilderExercise[]>(initialExercises);

  const addExercises = useCallback((selectedExercises: BuilderExercise[]) => {
    setExercises((current) => {
      const existingIds = new Set(current.map((exercise) => exercise.id));
      return [
        ...current,
        ...selectedExercises.filter((exercise) => !existingIds.has(exercise.id)),
      ];
    });
  }, []);

  const updateExercise = useCallback((updatedExercise: BuilderExercise) => {
    setExercises((current) =>
      current.map((exercise) =>
        exercise.id === updatedExercise.id ? updatedExercise : exercise,
      ),
    );
  }, []);

  const removeExercise = useCallback((exerciseId: string) => {
    setExercises((current) =>
      current.filter((exercise) => exercise.id !== exerciseId),
    );
  }, []);

  const moveExercise = useCallback((exerciseId: string, direction: -1 | 1) => {
    setExercises((current) => {
      const index = current.findIndex((exercise) => exercise.id === exerciseId);
      const nextIndex = index + direction;

      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) {
        return current;
      }

      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }, []);

  const hasExercises = useMemo(() => exercises.length > 0, [exercises.length]);

  return {
    exercises,
    setExercises,
    addExercises,
    updateExercise,
    removeExercise,
    moveExercise,
    hasExercises,
  };
}
