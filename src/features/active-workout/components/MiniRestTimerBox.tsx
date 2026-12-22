// src/features/active-workout/components/MiniRestTimerBox.tsx

import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

interface MiniRestTimerBoxProps {
  visible: boolean;
  formattedTime: string;
  bottomOffset: number;
  onPress: () => void;
}

/**
 * Floating right-side rest timer pill shown when the user returns to the
 * active workout while rest is still counting down.
 */
export function MiniRestTimerBox({
  visible,
  formattedTime,
  bottomOffset,
  onPress,
}: MiniRestTimerBoxProps) {
  const { colors } = useAppTheme();

  if (!visible) return null;

  return (
    <Pressable
      onPress={onPress}
      style={{ bottom: bottomOffset }}
      className="absolute right-5 flex-row items-center gap-2 rounded-2xl border border-lime bg-surface px-4 py-3 shadow-lg active:opacity-85"
    >
      <View className="h-2 w-2 rounded-full bg-lime" />
      <View>
        <Text className="text-[9px] font-inter-bold uppercase tracking-wider text-muted-text">
          Rest
        </Text>
        <Text className="text-sm font-inter-bold text-primary-text">
          {formattedTime}
        </Text>
      </View>
      <Ionicons name="expand-outline" size={16} color={colors.lime} />
    </Pressable>
  );
}
