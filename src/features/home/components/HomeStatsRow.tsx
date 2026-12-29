// src/features/home/components/HomeStatsRow.tsx

import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import type { HomeWeeklyStats } from "../utils/home-stats";

interface HomeStatsRowProps {
  stats: HomeWeeklyStats;
}

export function HomeStatsRow({ stats }: HomeStatsRowProps) {
  const { colors } = useAppTheme();

  const items: {
    label: string;
    value: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
      {
        label: "Sessions",
        value: String(stats.thisWeekCount),
        icon: "calendar-outline",
      },
      {
        label: "Sets logged",
        value: String(stats.thisWeekSets),
        icon: "layers-outline",
      },
      {
        label: "Week time",
        value: stats.thisWeekDurationLabel,
        icon: "time-outline",
      },
    ];

  return (
    <View className="flex-row gap-2.5">
      {items.map((item) => (
        <View
          key={item.label}
          className="flex-1 rounded-2xl border border-border bg-surface px-3.5 py-3.5"
        >
          <View className="flex-row items-center justify-between">
            <Text
              numberOfLines={1}
              className="text-xl font-inter-bold text-lime"
            >
              {item.value}
            </Text>
            <Ionicons name={item.icon} size={15} color={colors.mutedText} />
          </View>
          <Text className="mt-1.5 text-xs font-inter-medium text-muted-text">
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
