// src/features/home/components/HomeLastWorkoutCard.tsx

import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import type { CompletedSessionSummary } from "@/features/active-workout/repositories/workout-session.repository";
import { formatDurationLabel } from "@/features/history/utils/format-history-copy";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

interface HomeLastWorkoutCardProps {
  session: CompletedSessionSummary;
  onPress: (sessionId: string) => void;
  onSeeHistory: () => void;
}

export function HomeLastWorkoutCard({
  session,
  onPress,
  onSeeHistory,
}: HomeLastWorkoutCardProps) {
  const { colors } = useAppTheme();

  return (
    <View>
      <View className="mb-2.5 flex-row items-center justify-between">
        <Text className="text-xs font-inter-bold uppercase tracking-wider text-muted-text">
          Last Workout
        </Text>
        <Pressable onPress={onSeeHistory} hitSlop={8}>
          <Text className="text-xs font-inter-bold text-lime">History</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => onPress(session.id)}
        className="flex-row items-center justify-between rounded-2xl border border-border bg-surface p-4 active:opacity-85"
      >
        <View className="flex-1 pr-3">
          <Text
            numberOfLines={1}
            className="text-base font-inter-bold text-primary-text"
          >
            {session.workoutNameSnapshot}
          </Text>
          <Text className="mt-0.5 text-xs font-inter-medium text-muted-text">
            {format(session.completedAt, "EEE, dd MMM")} ·{" "}
            {formatDurationLabel(session.durationSeconds)} ·{" "}
            {session.completedSetCount}/{session.totalSetCount} sets
          </Text>
        </View>

        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.mutedText}
        />
      </Pressable>
    </View>
  );
}
