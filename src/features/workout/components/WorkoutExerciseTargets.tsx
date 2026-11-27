// src\features\workout\components\WorkoutExerciseTargets.tsx
import { Pressable, Text, View } from "react-native";
import type { BuilderExercise } from "@/features/workout/types/workout-builder.types";

interface WorkoutExerciseTargetsProps {
  exercise: BuilderExercise;
  onChange: (exercise: BuilderExercise) => void;
}

export function WorkoutExerciseTargets({
  exercise,
  onChange,
}: WorkoutExerciseTargetsProps) {
  return (
    <View className="mt-3 flex-row flex-wrap justify-between gap-y-2">
      {(["sets", "repsMin", "repsMax", "rest"] as const).map((field) => {
        const label = field === "rest"
          ? "Rest (sec)"
          : field === "sets"
            ? "Sets"
            : field === "repsMin"
              ? "Min reps"
              : "Max reps";
        const step = field === "rest" ? 15 : 1;
        const minimum = field === "rest" ? 0 : 1;
        const value = exercise[field];
        const canDecrease =
          field === "repsMax" ? value > exercise.repsMin : value > minimum;

        return (
          <View key={field} className="w-[48%]">
            <Text className="mb-1 text-[9px] font-inter-medium uppercase tracking-wider text-muted-text">
              {label}
            </Text>
            <View className="h-9 flex-row items-center justify-between rounded-lg border border-border bg-canvas px-1">
              <Pressable
                accessibilityLabel={`Decrease ${label}`}
                disabled={!canDecrease}
                onPress={() =>
                  onChange({
                    ...exercise,
                    [field]: Math.max(minimum, value - step),
                  })
                }
                className="h-7 w-7 items-center justify-center rounded-md bg-surface disabled:opacity-30"
              >
                <Text className="text-base font-inter-bold text-primary-text">−</Text>
              </Pressable>
              <Text className="text-[11px] font-inter-bold text-primary-text">
                {value}
              </Text>
              <Pressable
                accessibilityLabel={`Increase ${label}`}
                onPress={() => {
                  const nextValue = value + step;
                  if (field === "repsMin" && nextValue > exercise.repsMax) {
                    onChange({ ...exercise, repsMin: nextValue, repsMax: nextValue });
                    return;
                  }
                  onChange({ ...exercise, [field]: nextValue });
                }}
                className="h-7 w-7 items-center justify-center rounded-md bg-lime"
              >
                <Text className="text-base font-inter-bold text-lime-foreground">+</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}
