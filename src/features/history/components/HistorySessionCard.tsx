// src/features/history/components/HistorySessionCard.tsx

import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import { ActiveWorkoutSession } from "@/features/active-workout/domain/active-workout-session";
import type { CompletedSessionSummary } from "@/features/active-workout/repositories/workout-session.repository";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { formatDurationLabel } from "../utils/format-history-copy";

interface HistorySessionCardProps {
  session: CompletedSessionSummary;
  onPress: (sessionId: string) => void;
  onCopyPress: (sessionId: string) => void;
  onResumePress?: (sessionId: string) => void;
}

export function HistorySessionCard({
  session,
  onPress,
  onCopyPress,
  onResumePress,
}: HistorySessionCardProps) {
  const { colors } = useAppTheme();
  const canResumeToday = ActiveWorkoutSession.canResumeSameDay(
    session.completedAt,
  );

  return (
    <Pressable
      onPress={() => onPress(session.id)}
      className="mb-3 rounded-2xl border border-border bg-surface p-4 active:bg-elevated"
    >
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-3">
          <Text
            className="text-lg font-inter-bold text-primary-text"
            numberOfLines={1}
          >
            {session.workoutNameSnapshot}
          </Text>
          <Text className="mt-1 text-xs font-inter-medium text-muted-text">
            {format(session.completedAt, "EEE, dd MMM yyyy · h:mm a")}
          </Text>
        </View>

        <Pressable
          onPress={(event) => {
            event.stopPropagation();
            onCopyPress(session.id);
          }}
          hitSlop={10}
          accessibilityLabel={`Copy ${session.workoutNameSnapshot} log`}
          className="h-9 w-9 items-center justify-center rounded-xl border border-border bg-elevated active:opacity-80"
        >
          <Ionicons name="copy-outline" size={16} color={colors.lime} />
        </Pressable>
      </View>

      <View className="mt-3.5 flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex-row flex-wrap items-center gap-2">
          <View className="rounded-full border border-border bg-elevated px-3 py-1">
            <Text className="text-[11px] font-inter-semibold text-muted-text">
              {formatDurationLabel(session.durationSeconds)}
            </Text>
          </View>
          <View className="rounded-full border border-border bg-elevated px-3 py-1">
            <Text className="text-[11px] font-inter-semibold text-muted-text">
              {session.exerciseCount} exercises
            </Text>
          </View>
          <View className="rounded-full border border-border bg-elevated px-3 py-1">
            <Text className="text-[11px] font-inter-semibold text-lime">
              {session.completedSetCount}/{session.totalSetCount} sets
            </Text>
          </View>
        </View>

        {canResumeToday && onResumePress ? (
          <Pressable
            onPress={(event) => {
              event.stopPropagation();
              onResumePress(session.id);
            }}
            hitSlop={6}
            className="rounded-full border border-lime/60 bg-lime/15 px-3 py-1 active:opacity-80"
          >
            <Text className="text-[11px] font-inter-bold text-lime">
              Resume
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}
