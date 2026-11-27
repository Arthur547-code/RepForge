// src\features\workout\components\WorkoutBuilderHeader.tsx
import { Pressable, Text, View } from "react-native";

interface WorkoutBuilderHeaderProps {
  title: string;
  badgeText?: string;
  onBack: () => void;
}

export function WorkoutBuilderHeader({
  title,
  badgeText = "DRAFT",
  onBack,
}: WorkoutBuilderHeaderProps) {
  return (
    <View className="flex-row items-center justify-between pt-3 pb-5">
      <Pressable
        accessibilityLabel="Go back"
        hitSlop={12}
        onPress={onBack}
        className="h-11 w-10 items-start justify-center"
      >
        <Text className="text-primary-text text-3xl font-inter">‹</Text>
      </Pressable>
      <Text className="text-primary-text text-lg font-inter-bold">{title}</Text>
      <Text className="text-lime text-[10px] font-inter-bold tracking-wide">
        {badgeText}
      </Text>
    </View>
  );
}
