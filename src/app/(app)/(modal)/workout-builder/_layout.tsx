// src\app\(app)\(modal)\workout-builder\_layout.tsx
import { Stack } from "expo-router";

export default function WorkoutBuilderLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="create" />
      <Stack.Screen name="[id]" />
    </Stack>
  );
}
