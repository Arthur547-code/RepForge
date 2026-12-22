// src\features\workout\components\screen\WorkoutDetailScreen.tsx
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import { useWorkout } from "@/features/workout/hooks/useWorkouts";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { authClient } from "@/lib/auth/auth-client";
import { profileService } from "@/features/profile/services/profile.service";
import {
  useActiveSession,
  useLatestCompletedForWorkout,
  useResumeSameDayWorkout,
  useStartWorkout,
} from "@/features/active-workout/hooks/useActiveWorkout";

export default function WorkoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { data: session } = authClient.useSession();
  const [storedUserId, setStoredUserId] = useState<string | null>(null);

  useEffect(() => {
    profileService.getStoredUserId().then(setStoredUserId);
  }, []);

  const userId = session?.user?.id ?? storedUserId ?? "";
  const { data: workout, isLoading } = useWorkout(id);
  // [ACTIVE WORKOUT] Hooks for active session, same-day resume, and starting a workout
  const { data: activeSession } = useActiveSession(userId || undefined);
  const { data: latestCompleted } = useLatestCompletedForWorkout(
    userId || undefined,
    id,
  );
  const startWorkout = useStartWorkout(userId);
  const resumeSameDay = useResumeSameDayWorkout(userId);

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

  // [ACTIVE WORKOUT] CTA state: active session vs same-day resume vs fresh start
  const isThisWorkoutActive = activeSession?.workoutId === workout.id;
  const canResumeToday = Boolean(
    !isThisWorkoutActive &&
      latestCompleted?.canResumeToday &&
      latestCompleted.session,
  );
  const isBusy = startWorkout.isPending || resumeSameDay.isPending;

  const navigateToSession = (sessionId: string) => {
    router.push(`/active-workout/${sessionId}` as Href);
  };

  const handleStartFresh = async () => {
    if (!userId) {
      Alert.alert("Sign in required", "Please sign in to start a workout.");
      return;
    }
    try {
      const started = await startWorkout.mutateAsync(workout.id);
      navigateToSession(started.id);
    } catch (error) {
      Alert.alert(
        "Cannot start workout",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const handleResumeToday = async () => {
    if (!latestCompleted?.session) return;
    try {
      const resumed = await resumeSameDay.mutateAsync(
        latestCompleted.session.id,
      );
      navigateToSession(resumed.id);
    } catch (error) {
      Alert.alert(
        "Cannot resume workout",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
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
            <View className="mt-4 flex-row flex-wrap items-center gap-2">
              <Text className="text-xs font-inter-medium text-muted-text">{workout.items.length} exercises · {workout.items.reduce((total, item) => total + item.targetSets, 0)} total sets</Text>
              {/* [ACTIVE WORKOUT] Next scheduled session date */}
              {workout.nextSessionDate ? (
                <View className="rounded-full border border-border bg-elevated px-2.5 py-1">
                  <Text className="text-[11px] font-inter-semibold text-lime">
                    Next: {format(workout.nextSessionDate, "dd MMM")}
                  </Text>
                </View>
              ) : null}
            </View>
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

      {/* [ACTIVE WORKOUT] Sticky Action Bar: Resume active, Same-day resume, or Start fresh */}
      <View
        className="absolute bottom-0 left-0 right-0 border-t border-border bg-canvas px-5 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
      >
        {isThisWorkoutActive && activeSession ? (
          <Pressable
            onPress={() => navigateToSession(activeSession.id)}
            className="h-14 flex-row items-center justify-center gap-2 rounded-2xl bg-lime active:opacity-85"
          >
            <Ionicons name="play" size={18} color={colors.limeForeground} />
            <Text className="text-sm font-inter-bold text-lime-foreground">
              Resume Active Workout
            </Text>
          </Pressable>
        ) : canResumeToday ? (
          <View className="flex-row gap-3">
            <Pressable
              disabled={isBusy}
              onPress={handleResumeToday}
              className="h-14 flex-1 flex-row items-center justify-center gap-2 rounded-2xl border border-lime bg-surface active:opacity-85 disabled:opacity-50"
            >
              <Text className="text-xs font-inter-bold text-lime">
                Resume Today&apos;s
              </Text>
            </Pressable>
            <Pressable
              disabled={isBusy}
              onPress={handleStartFresh}
              className="h-14 flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-lime active:opacity-85 disabled:opacity-50"
            >
              <Ionicons name="play" size={16} color={colors.limeForeground} />
              <Text className="text-xs font-inter-bold text-lime-foreground">
                Start New
              </Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            disabled={isBusy}
            onPress={handleStartFresh}
            className="h-14 flex-row items-center justify-center gap-2 rounded-2xl bg-lime active:opacity-85 disabled:opacity-50"
          >
            <Ionicons name="play" size={18} color={colors.limeForeground} />
            <Text className="text-sm font-inter-bold text-lime-foreground">
              Start Workout
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
