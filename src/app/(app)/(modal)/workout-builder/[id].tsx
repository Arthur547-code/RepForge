// src\app\(app)\(modal)\workout-builder\[id].tsx
import { useLocalSearchParams } from "expo-router";
import { WorkoutBuilderScreen } from "@/features/workout/components/screen/WorkoutBuilderScreen";

export default function EditWorkoutRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <WorkoutBuilderScreen mode="edit" workoutId={id} />;
}
