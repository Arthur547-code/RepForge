// src/features/home/components/HomeActiveBanner.tsx

import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ActiveWorkoutSessionState } from "@/features/active-workout/domain/active-workout-session";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

interface HomeActiveBannerProps {
  session: ActiveWorkoutSessionState;
  onResume: (sessionId: string) => void;
}

export function HomeActiveBanner({ session, onResume }: HomeActiveBannerProps) {
  const { colors } = useAppTheme();
  const completedSets = session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.isCompleted).length,
    0,
  );
  const totalSets = session.exercises.reduce(
    (sum, ex) => sum + ex.sets.length,
    0,
  );

  return (
    <Pressable
      onPress={() => onResume(session.id)}
      className="rounded-2xl border border-lime/50 bg-lime/15 p-4 active:opacity-85"
    >
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <View className="h-2 w-2 rounded-full bg-lime" />
            <Text className="text-[11px] font-inter-bold uppercase tracking-wider text-lime">
              Workout In Progress
            </Text>
          </View>
          <Text
            numberOfLines={1}
            className="mt-1 text-base font-inter-bold text-primary-text"
          >
            {session.workoutNameSnapshot}
          </Text>
          <Text className="mt-0.5 text-xs font-inter-medium text-muted-text">
            {session.exercises.length} exercises · {completedSets}/{totalSets}{" "}
            sets done
          </Text>
        </View>

        <View className="flex-row items-center gap-1.5 rounded-xl bg-lime px-3.5 py-2.5">
          <Ionicons name="play" size={14} color={colors.limeForeground} />
          <Text className="text-xs font-inter-bold text-lime-foreground">
            Resume
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
