// src\features\workout\components\WorkoutExercisePicker.tsx
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useInfiniteExercises,
  useMuscleFilters,
} from "@/features/exercises/hooks/useExercises";
import { ExerciseDetailSheet } from "@/features/exercises/components/ExerciseDetailSheet";
import { MuscleFilterBar } from "@/features/exercises/components/MuscleFilterBar";
import { SearchBar } from "@/components/ui/SearchBar";
import type { ParsedExercise } from "@/features/exercises/services/exercise.service";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import type { BuilderExercise } from "@/features/workout/types/workout-builder.types";

interface WorkoutExercisePickerProps {
  visible: boolean;
  selectedIds: string[];
  onClose: () => void;
  onDone: (exercises: BuilderExercise[]) => void;
}

const toBuilderExercise = (exercise: ParsedExercise): BuilderExercise => ({
  id: exercise.id,
  name: exercise.name,
  image: exercise.images[0] ?? null,
  sets: 3,
  repsMin: 10,
  repsMax: 10,
  rest: 90,
});

export function WorkoutExercisePicker({
  visible,
  selectedIds,
  onClose,
  onDone,
}: WorkoutExercisePickerProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const [search, setSearch] = useState("");
  const [muscle, setMuscle] = useState("all");
  const [selected, setSelected] = useState<Record<string, BuilderExercise>>({});
  const [details, setDetails] = useState<ParsedExercise | null>(null);
  const {
    data: pages,
    isLoading,
    isFetchingNextPage,
    fetchNextPage,
    hasNextPage,
  } = useInfiniteExercises(search, muscle);
  const { data: muscles = ["all"] } = useMuscleFilters();

  // why use useMemo here? Because we want to avoid re-computing the exercises array on every render, especially when the pages data hasn't changed. This can improve performance, particularly when dealing with large datasets or complex computations. By using useMemo, we ensure that the exercises array is only recalculated when the pages data changes, preventing unnecessary re-renders and improving the efficiency of our component.
  // How it's working: useMemo takes a function and a dependency array. It will only recompute the value when one of the dependencies has changed. In this case, we are passing pages as a dependency, so the exercises array will only be recalculated when pages changes.
  const exercises = useMemo(() => pages?.pages.flat() ?? [], [pages]);
  const selectedCount = Object.keys(selected).length;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        className="flex-1 bg-canvas px-5"
        style={{ paddingTop: insets.top + 12 }}
      >
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-1">
            <Text className="text-lg font-inter-bold text-primary-text">
              Choose exercises
            </Text>
            <Text className="mt-1 text-xs font-inter text-muted-text">
              Select several exercises, then tap Done ({selectedCount} new)
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel="Close exercise picker"
          >
            <Ionicons name="close" size={24} color={colors.mutedText} />
          </Pressable>
        </View>

        <SearchBar
          onSearchChange={setSearch}
          placeholder="Search exercises"
          className="mb-2"
        />
        <MuscleFilterBar
          muscles={muscles}
          selectedMuscle={muscle}
          onSelectMuscle={setMuscle}
        />

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={colors.lime} />
          </View>
        ) : (
          <FlatList
            data={exercises}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingTop: 10, paddingBottom: 100 }}
            keyboardShouldPersistTaps="handled"
            onEndReached={() => {
              if (hasNextPage && !isFetchingNextPage) fetchNextPage();
            }}
            onEndReachedThreshold={0.5}
            renderItem={({ item }) => {
              const alreadyAdded = selectedIds.includes(item.id);
              const isSelected = alreadyAdded || Boolean(selected[item.id]);
              return (
                <View
                  className={`mb-2 rounded-2xl border border-border bg-surface p-3 ${isSelected ? "border-lime/60" : ""}`}
                >
                  <Pressable
                    disabled={alreadyAdded}
                    onPress={() =>
                      // logic of toggling selection: if the exercise is already selected, remove it from the selected state; if it's not selected, add it to the selected state. This allows users to select or deselect exercises in the picker.
                      setSelected((current) => {
                        const next = { ...current };
                        if (next[item.id]) delete next[item.id];
                        else next[item.id] = toBuilderExercise(item);
                        return next;
                      })
                    }
                    className="flex-row items-center active:opacity-70"
                  >
                    {item.images[0] ? (
                      <Image
                        source={{ uri: item.images[0] }}
                        className="mr-3 h-14 w-14 rounded-xl bg-canvas"
                        resizeMode="cover"
                      />
                    ) : (
                      <View className="mr-3 h-14 w-14 items-center justify-center rounded-xl bg-canvas">
                        <Ionicons
                          name="barbell-outline"
                          size={22}
                          color={colors.mutedText}
                        />
                      </View>
                    )}
                    <View className="flex-1">
                      <Text className="text-sm font-inter-semibold text-primary-text">
                        {item.name}
                      </Text>
                      <Text className="mt-1 text-xs font-inter text-muted-text">
                        {item.primaryMuscle ?? "General"} ·{" "}
                        {item.equipment ?? "Bodyweight"}
                      </Text>
                    </View>
                    <View
                      className={`h-7 w-7 items-center justify-center rounded-full border ${isSelected ? "border-lime bg-lime" : "border-border bg-canvas"}`}
                    >
                      {isSelected && (
                        <Ionicons name="checkmark" size={17} color={colors.limeForeground} />
                      )}
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => setDetails(item)}
                    className="mt-2 self-end px-1"
                    hitSlop={6}
                  >
                    <Text className="text-[10px] font-inter-bold uppercase tracking-wider text-lime">
                      View details
                    </Text>
                  </Pressable>
                </View>
              );
            }}
            ListEmptyComponent={
              <Text className="py-10 text-center text-sm font-inter text-muted-text">
                No exercises found. Sync the exercise library and try again.
              </Text>
            }
            ListFooterComponent={
              isFetchingNextPage ? <ActivityIndicator color={colors.lime} /> : null
            }
          />
        )}

        <View
          className="absolute bottom-0 left-0 right-0 border-t border-border bg-canvas px-5 pt-4"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <Pressable
            onPress={() => onDone(Object.values(selected))}
            className="h-12 items-center justify-center rounded-xl bg-lime active:opacity-85"
          >
            <Text className="text-xs font-inter-bold text-lime-foreground">
              Done{selectedCount > 0 ? ` · Add ${selectedCount}` : ""}
            </Text>
          </Pressable>
        </View>
      </View>
      <ExerciseDetailSheet
        visible={Boolean(details)}
        exercise={details}
        onClose={() => setDetails(null)}
      />
    </Modal>
  );
}
