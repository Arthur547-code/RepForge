// src/features/home/components/HomeQuickStartSection.tsx

import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { WorkoutCardViewModel } from "@/features/workout/mappers/workout-card.mapper";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

interface HomeQuickStartSectionProps {
  workouts: WorkoutCardViewModel[];
  startingWorkoutId: string | null;
  hasActiveSession: boolean;
  onStartWorkout: (workoutId: string) => void;
  onOpenWorkout: (workoutId: string) => void;
  onSeeAll: () => void;
  onCreateWorkout: () => void;
}

export function HomeQuickStartSection({
  workouts,
  startingWorkoutId,
  hasActiveSession,
  onStartWorkout,
  onOpenWorkout,
  onSeeAll,
  onCreateWorkout,
}: HomeQuickStartSectionProps) {
  const { colors } = useAppTheme();
  const topWorkouts = workouts.slice(0, 3);

  return (
    <View>
      <View className="mb-2.5 flex-row items-center justify-between">
        <Text className="text-base font-inter-bold text-primary-text">
          Your templates
        </Text>
        {workouts.length > 0 ? (
          <Pressable onPress={onSeeAll} hitSlop={8}>
            <Text className="text-xs font-inter-bold uppercase tracking-wider text-lime">
              See All
            </Text>
          </Pressable>
        ) : null}
      </View>

      {topWorkouts.length === 0 ? (
        <View className="items-center rounded-2xl border border-border bg-surface px-5 py-7">
          <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl border border-border bg-canvas">
            <Ionicons name="barbell-outline" size={22} color={colors.lime} />
          </View>
          <Text className="text-base font-inter-bold text-primary-text">
            No workout templates yet
          </Text>
          <Text className="mt-1 text-center text-xs font-inter text-muted-text">
            Create your first routine to start logging sets in seconds.
          </Text>
          <Pressable
            onPress={onCreateWorkout}
            className="mt-4 rounded-full bg-lime px-5 py-2.5 active:opacity-85"
          >
            <Text className="text-xs font-inter-bold text-lime-foreground">
              Create Workout
            </Text>
          </Pressable>
        </View>
      ) : (
        <View className="gap-2.5">
          {topWorkouts.map((workout, index) => {
            const isStarting = startingWorkoutId === workout.id;
            const isFeatured = index === 0;
            return (
              <Pressable
                key={workout.id}
                onPress={() => onOpenWorkout(workout.id)}
                className="flex-row items-center justify-between rounded-2xl border border-border bg-surface p-3.5 active:opacity-85"
              >
                <View className="flex-1 flex-row items-center gap-3 pr-3">
                  <View
                    className={`h-11 w-11 items-center justify-center rounded-xl ${
                      isFeatured ? "bg-lime/15" : "bg-canvas"
                    }`}
                  >
                    <Ionicons
                      name={isFeatured ? "barbell" : "flash-outline"}
                      size={18}
                      color={isFeatured ? colors.lime : colors.mutedText}
                    />
                  </View>

                  <View className="flex-1">
                    <Text
                      numberOfLines={1}
                      className="text-sm font-inter-bold text-primary-text"
                    >
                      {workout.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="mt-0.5 text-xs font-inter text-muted-text"
                    >
                      {workout.musclesLabel ||
                        `${workout.exerciseCount} exercises · ${workout.totalSets} sets`}
                    </Text>
                  </View>
                </View>

                <Pressable
                  disabled={Boolean(startingWorkoutId) || hasActiveSession}
                  onPress={(event) => {
                    event.stopPropagation();
                    onStartWorkout(workout.id);
                  }}
                  className={`flex-row items-center gap-1 rounded-xl px-3 py-2 ${
                    hasActiveSession
                      ? "bg-canvas opacity-50"
                      : "border border-border bg-canvas"
                  }`}
                >
                  {isStarting ? (
                    <ActivityIndicator size="small" color={colors.lime} />
                  ) : (
                    <>
                      <Ionicons
                        name="play"
                        size={12}
                        color={hasActiveSession ? colors.mutedText : colors.lime}
                      />
                      <Text
                        className={`text-xs font-inter-bold ${
                          hasActiveSession
                            ? "text-muted-text"
                            : "text-primary-text"
                        }`}
                      >
                        Start
                      </Text>
                    </>
                  )}
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
