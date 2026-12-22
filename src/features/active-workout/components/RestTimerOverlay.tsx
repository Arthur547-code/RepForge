// src/features/active-workout/components/RestTimerOverlay.tsx

import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

interface RestTimerOverlayProps {
  visible: boolean;
  formattedTime: string;
  progress: number;
  onAdjust: (deltaSeconds: number) => void;
  onSkip: () => void;
  onReturnToWorkout: () => void;
}

export function RestTimerOverlay({
  visible,
  formattedTime,
  progress,
  onAdjust,
  onSkip,
  onReturnToWorkout,
}: RestTimerOverlayProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onReturnToWorkout}
    >
      <View
        className="flex-1 justify-between bg-canvas px-6"
        style={{
          paddingTop: insets.top + 20,
          paddingBottom: Math.max(insets.bottom, 24),
        }}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-inter-bold uppercase tracking-[2px] text-lime">
            Rest Timer
          </Text>
          <Pressable
            onPress={onReturnToWorkout}
            className="flex-row items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-2 active:opacity-80"
          >
            <Ionicons name="chevron-down" size={16} color={colors.primaryText} />
            <Text className="text-xs font-inter-semibold text-primary-text">
              Return to workout
            </Text>
          </Pressable>
        </View>

        {/* Center Countdown */}
        <View className="items-center">
          <View className="h-60 w-60 items-center justify-center rounded-full border-4 border-lime/30 bg-surface">
            <Text className="text-xs font-inter-bold uppercase tracking-[2px] text-muted-text">
              REST
            </Text>
            <Text className="mt-2 text-5xl font-inter-bold tracking-tight text-primary-text">
              {formattedTime}
            </Text>
            <View className="mt-4 h-1.5 w-32 overflow-hidden rounded-full bg-elevated">
              <View
                className="h-full rounded-full bg-lime"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </View>
          </View>

          {/* Adjust +/- 15s */}
          <View className="mt-8 flex-row items-center gap-4">
            <Pressable
              onPress={() => onAdjust(-15)}
              className="rounded-2xl border border-border bg-surface px-6 py-3.5 active:opacity-80"
            >
              <Text className="text-sm font-inter-bold text-primary-text">
                -15s
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onAdjust(15)}
              className="rounded-2xl border border-border bg-surface px-6 py-3.5 active:opacity-80"
            >
              <Text className="text-sm font-inter-bold text-primary-text">
                +15s
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Bottom Actions */}
        <View className="gap-3">
          <Pressable
            onPress={onSkip}
            className="h-14 items-center justify-center rounded-2xl border border-border bg-surface active:opacity-80"
          >
            <Text className="text-sm font-inter-bold text-primary-text">
              Skip Rest
            </Text>
          </Pressable>
          <Pressable
            onPress={onReturnToWorkout}
            className="h-14 items-center justify-center rounded-2xl bg-lime active:opacity-85"
          >
            <Text className="text-sm font-inter-bold text-lime-foreground">
              Return to Workout
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
