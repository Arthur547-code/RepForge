// src/app/(app)/active-workout/[sessionId].tsx
import { useLocalSearchParams } from "expo-router";
import { ActiveWorkoutScreen } from "@/features/active-workout/screens/ActiveWorkoutScreen";

export default function ActiveWorkoutRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();

  return <ActiveWorkoutScreen sessionId={sessionId ?? ""} />;
}
