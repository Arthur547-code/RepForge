// src\features\workout\components\WorkoutExerciseCard.tsx
import { Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import type { BuilderExercise } from "@/features/workout/types/workout-builder.types";
import { WorkoutExerciseTargets } from "./WorkoutExerciseTargets";

const formatRest = (seconds: number) => `${seconds}s`;

interface WorkoutExerciseCardProps {
  exercise: BuilderExercise;
  index: number;
  onChange: (exercise: BuilderExercise) => void;
  onRemove: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export function WorkoutExerciseCard({
  exercise,
  index,
  onChange,
  onRemove,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
}: WorkoutExerciseCardProps) {
  const { colors } = useAppTheme();

  return (
    <View className="rounded-2xl border border-border bg-surface p-3">
      <View className="flex-row items-center">
        <Text className="mr-2 w-6 text-[11px] font-inter-bold text-lime">
          {String(index + 1).padStart(2, "0")}
        </Text>
        {exercise.image ? (
          <Image
            source={{ uri: exercise.image }}
            className="mr-3 h-12 w-12 rounded-xl bg-canvas"
            resizeMode="cover"
          />
        ) : (
          <View className="mr-3 h-12 w-12 items-center justify-center rounded-xl bg-canvas">
            <Ionicons name="barbell-outline" size={20} color={colors.mutedText} />
          </View>
        )}
        <View className="flex-1">
          <Text numberOfLines={2} className="text-[12px] font-inter-bold text-primary-text">
            {exercise.name}
          </Text>
          <Text className="mt-1 text-[9px] font-inter text-muted-text">
            {exercise.sets} sets × {exercise.repsMin}-{exercise.repsMax} reps · Rest {formatRest(exercise.rest)}
          </Text>
        </View>
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel={`Remove ${exercise.name}`}>
          <Ionicons name="close" size={19} color={colors.mutedText} />
        </Pressable>
      </View>

      <View className="mt-3 flex-row items-center justify-between border-t border-border pt-2">
        <Text className="text-[9px] font-inter-medium uppercase tracking-wider text-muted-text">
          Order
        </Text>
        <View className="flex-row gap-2">
          <Pressable
            accessibilityLabel={`Move ${exercise.name} up`}
            disabled={!canMoveUp}
            onPress={onMoveUp}
            className="h-7 w-9 items-center justify-center rounded-md bg-canvas disabled:opacity-30"
          >
            <Ionicons name="chevron-up" size={17} color={colors.primaryText} />
          </Pressable>
          <Pressable
            accessibilityLabel={`Move ${exercise.name} down`}
            disabled={!canMoveDown}
            onPress={onMoveDown}
            className="h-7 w-9 items-center justify-center rounded-md bg-canvas disabled:opacity-30"
          >
            <Ionicons name="chevron-down" size={17} color={colors.primaryText} />
          </Pressable>
        </View>
      </View>

      <WorkoutExerciseTargets exercise={exercise} onChange={onChange} />
    </View>
  );
}
