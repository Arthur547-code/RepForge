// src\features\workout\components\screen\WorkoutDetailScreen.tsx
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useWorkout } from "@/features/workout/hooks/useWorkouts";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

export default function WorkoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { data: workout, isLoading } = useWorkout(id);

  if (isLoading) {
    return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator color={colors.lime} /></View>;
  }

  if (!workout) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        <Text className="text-lg font-inter-bold text-primary-text">Workout not found</Text>
        <Pressable onPress={() => router.back()} className="mt-5 rounded-xl bg-lime px-5 py-3">
          <Text className="font-inter-bold text-lime-foreground">Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <View className="flex-row items-center justify-between px-5 pb-4">
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Go back">
            <Ionicons name="arrow-back" size={22} color={colors.primaryText} />
          </Pressable>
          <Pressable onPress={() => router.replace(`/workout-builder/${workout.id}`)} className="rounded-lg border border-border bg-surface px-3 py-2">
            <Text className="text-[10px] font-inter-bold uppercase tracking-wider text-lime">Edit</Text>
          </Pressable>
        </View>

        <View className="mx-5 overflow-hidden rounded-3xl border border-border bg-surface">
          {workout.image || workout.imageLocalUri ? (
            <Image source={{ uri: workout.image ?? workout.imageLocalUri ?? undefined }} className="h-48 w-full" resizeMode="cover" />
          ) : (
            <View className="h-40 items-center justify-center bg-elevated">
              <Ionicons name="barbell-outline" size={52} color={colors.lime} />
            </View>
          )}
          <View className="p-5">
            <Text className="text-2xl font-inter-bold text-primary-text">{workout.name}</Text>
            {workout.description ? <Text className="mt-2 text-sm leading-5 font-inter text-muted-text">{workout.description}</Text> : null}
            <Text className="mt-4 text-xs font-inter-medium text-muted-text">{workout.items.length} exercises · {workout.items.reduce((total, item) => total + item.targetSets, 0)} total sets</Text>
          </View>
        </View>

        <Text className="mb-3 mt-7 px-5 text-[13px] font-inter-bold text-primary-text">Exercises</Text>
        <View className="gap-2 px-5">
          {workout.items.map((item, index) => (
            <View key={item.id} className="flex-row items-center rounded-2xl border border-border bg-surface p-3">
              <Text className="mr-3 w-6 text-[11px] font-inter-bold text-lime">{String(index + 1).padStart(2, "0")}</Text>
              <View className="flex-1">
                <Text className="text-sm font-inter-semibold text-primary-text">{item.exerciseName}</Text>
                <Text className="mt-1 text-xs font-inter text-muted-text">{item.targetSets} sets · {item.targetRepsMin}-{item.targetRepsMax} reps · {item.restSeconds}s rest</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
