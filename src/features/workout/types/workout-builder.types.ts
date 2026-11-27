export type WorkoutMode = "create" | "edit";

export interface WorkoutBuilderScreenProps {
  mode: WorkoutMode;
  workoutId?: string;
}

export interface BuilderExercise {
  id: string;
  name: string;
  image?: string | null;
  sets: number;
  repsMin: number;
  repsMax: number;
  rest: number;
}
