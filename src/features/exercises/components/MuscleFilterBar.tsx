// src/features/exercises/components/MuscleFilterBar.tsx
import { FlatList, Pressable, Text, View } from "react-native";

interface MuscleFilterBarProps {
  muscles: string[];
  selectedMuscle: string;
  onSelectMuscle: (muscle: string) => void;
}

export function MuscleFilterBar({
  muscles,
  selectedMuscle,
  onSelectMuscle,
}: MuscleFilterBarProps) {
  return (
    <View className="py-1">
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={muscles}
        keyExtractor={(item) => item}
        renderItem={({ item }) => {
          const isSelected = selectedMuscle.toLowerCase() === item.toLowerCase();
          return (
            <Pressable
              onPress={() => onSelectMuscle(item)}
              className={`mr-2 h-11 items-center justify-center rounded-full border px-5 active:opacity-80 ${
                isSelected
                  ? "border-lime bg-lime"
                  : "border-border bg-surface"
              }`}
            >
              <Text
                className={`text-xs font-inter-semibold capitalize ${
                  isSelected ? "text-lime-foreground" : "text-primary-text"
                }`}
              >
                {item}
              </Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
