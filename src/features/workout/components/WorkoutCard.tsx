// src/features/workout/components/WorkoutCard.tsx

import { Image, View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { WorkoutCardViewModel } from "../mappers/workout-card.mapper";

interface WorkoutCardProps {
  workout: WorkoutCardViewModel;
  onPress: (workoutId: string) => void;
  onOptionsPress?: (workoutId: string) => void;
}

export function WorkoutCard({
  workout,
  onPress,
  onOptionsPress,
}: WorkoutCardProps) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={() => onPress(workout.id)}
      className="bg-card active:bg-elevated border border-border rounded-2xl p-4 mb-3.5"
    >
      <View className="flex-row items-start">
        {/* Left Square Initial Avatar */}
        <View className="mr-3.5 h-14 w-14 overflow-hidden rounded-xl border border-border bg-elevated items-center justify-center">
          {workout.image ? (
            <Image source={{ uri: workout.image }} className="h-full w-full" resizeMode="cover" />
          ) : (
            <Ionicons name="barbell-outline" size={25} color={colors.lime} />
          )}
        </View>

        {/* Content Body */}
        <View className="flex-1 pr-2">
          {/* Title Row & Options Dots */}
          <View className="flex-row items-center justify-between">
            <Text
              className="text-primary-text font-bold text-lg tracking-tight flex-1 mr-2"
              numberOfLines={1}
            >
              {workout.name}
            </Text>
            <Pressable
              onPress={() => onOptionsPress?.(workout.id)}
              hitSlop={12}
              className="p-1 -mr-1"
            >
              <Ionicons name="ellipsis-horizontal" size={21} color={colors.mutedText} />
            </Pressable>
          </View>

          {/* Muscle Groups */}
          <Text
            className="text-muted-text text-xs font-medium mt-1 mb-2.5"
            numberOfLines={1}
          >
            {workout.musclesLabel}
          </Text>

          {/* Exercise & Sets Subtitle */}
          <Text className="text-muted-text text-xs font-medium">
            {workout.exerciseCount} exercises · {workout.totalSets} sets
          </Text>

          {/* Bottom Action Row: Duration Pill & Arrow */}
          <View className="flex-row items-center justify-between mt-3.5 pt-1">
            <View className="bg-elevated border border-border px-3.5 py-1.5 rounded-full">
              <Text className="text-muted-text font-semibold text-[11px]">
                {workout.estimatedMinutes} min
              </Text>
            </View>

            <View className="w-8 h-8 rounded-full bg-elevated border border-border items-center justify-center">
              <Ionicons name="arrow-forward" size={17} color={colors.lime} />
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
