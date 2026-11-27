// src\app\(app)\(tabs)\workouts.tsx
import { View } from "react-native";
import WorkoutsScreen from "@/features/workout/components/screen/WorkoutScreen";

export default function WorkoutsTab() {
  return (
    <View className="flex-1 bg-canvas">
      <WorkoutsScreen />
    </View>
  );
}
