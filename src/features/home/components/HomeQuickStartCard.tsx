// src/features/home/components/HomeQuickStartCard.tsx

import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

interface HomeQuickStartCardProps {
  isStarting: boolean;
  onQuickStart: () => void;
}

export function HomeQuickStartCard({
  isStarting,
  onQuickStart,
}: HomeQuickStartCardProps) {
  const { colors } = useAppTheme();

  return (
    <View>
      <View className="mb-2.5 flex-row items-center justify-between">
        <Text className="text-base font-inter-bold text-primary-text">
          Quick start
        </Text>
      </View>

      <View className="rounded-3xl border border-border bg-surface p-4">
        <View className="flex-row items-center justify-between">
          <View className="rounded-full border border-lime/30 bg-lime/15 px-3 py-1">
            <Text className="text-[10px] font-inter-bold uppercase tracking-wider text-lime">
              Freestyle
            </Text>
          </View>

          <View className="flex-row items-center gap-1">
            <Ionicons name="add-circle-outline" size={14} color={colors.mutedText} />
            <Text className="text-xs font-inter-medium text-muted-text">
              Add exercises live
            </Text>
          </View>
        </View>

        <Text className="mt-3 text-2xl font-inter-bold text-primary-text">
          Empty Workout
        </Text>
        <Text className="mt-1 text-xs font-inter text-muted-text">
          Start logging sets right away without a template.
        </Text>

        <Pressable
          disabled={isStarting}
          onPress={onQuickStart}
          className="mt-4 flex-row items-center justify-center gap-2 rounded-full bg-lime py-3.5 active:opacity-85"
        >
          {isStarting ? (
            <ActivityIndicator size="small" color={colors.limeForeground} />
          ) : (
            <>
              <Ionicons name="play" size={15} color={colors.limeForeground} />
              <Text className="text-sm font-inter-bold text-lime-foreground">
                Start empty workout
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}
