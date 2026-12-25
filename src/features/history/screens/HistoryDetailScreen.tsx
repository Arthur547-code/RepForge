// src/features/history/screens/HistoryDetailScreen.tsx

import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import { authClient } from "@/lib/auth/auth-client";
import { profileService } from "@/features/profile/services/profile.service";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { useHistoryDetail, useHistoryResume } from "../hooks/useHistory";
import {
  formatDurationLabel,
  formatSessionForCopy,
} from "../utils/format-history-copy";

interface HistoryDetailScreenProps {
  sessionId: string;
}

export function HistoryDetailScreen({ sessionId }: HistoryDetailScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { data: authSession } = authClient.useSession();
  const [storedUserId, setStoredUserId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    profileService
      .getStoredUserId()
      .then((id) => {
        if (isMounted) setStoredUserId(id);
      })
      .catch(() => {
        if (isMounted) setStoredUserId(null);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const userId = authSession?.user?.id ?? storedUserId ?? "";
  const {
    data: session,
    isLoading,
    canResumeToday,
  } = useHistoryDetail(sessionId);
  const resumeWorkout = useHistoryResume(userId);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator size="large" color={colors.lime} />
      </View>
    );
  }

  if (!session) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        <Text className="text-lg font-inter-bold text-primary-text">
          Workout session not found
        </Text>
        <Pressable
          onPress={() => router.back()}
          className="mt-5 rounded-xl bg-lime px-5 py-3"
        >
          <Text className="font-inter-bold text-lime-foreground">Go back</Text>
        </Pressable>
      </View>
    );
  }

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(formatSessionForCopy(session));
      Alert.alert("Copied", "Workout log copied to clipboard.");
    } catch {
      Alert.alert("Copy failed", "Unable to copy workout log.");
    }
  };

  const handleResume = async () => {
    if (!userId) return;
    try {
      const resumed = await resumeWorkout.mutateAsync(session.id);
      router.replace(`/active-workout/${resumed.id}` as Href);
    } catch (error) {
      Alert.alert(
        "Cannot resume workout",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const totalCompletedSets = session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((set) => set.isCompleted).length,
    0,
  );

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      {/* Top Bar */}
      <View className="flex-row items-center justify-between px-5 pb-4 pt-2">
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={colors.primaryText} />
        </Pressable>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => void handleCopy()}
            className="flex-row items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 active:opacity-80"
          >
            <Ionicons name="copy-outline" size={15} color={colors.lime} />
            <Text className="text-xs font-inter-bold text-primary-text">
              Copy
            </Text>
          </Pressable>

          {canResumeToday ? (
            <Pressable
              disabled={resumeWorkout.isPending}
              onPress={() => void handleResume()}
              className="rounded-xl bg-lime px-3.5 py-2 active:opacity-85 disabled:opacity-50"
            >
              <Text className="text-xs font-inter-bold text-lime-foreground">
                Resume Today
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: Math.max(insets.bottom, 24) + 16,
        }}
      >
        {/* Summary Card */}
        <View className="rounded-3xl border border-border bg-surface p-5">
          <Text className="text-2xl font-inter-bold text-primary-text">
            {session.workoutNameSnapshot}
          </Text>
          <Text className="mt-1 text-xs font-inter-medium text-muted-text">
            {format(
              session.completedAt ?? session.startedAt,
              "EEEE, dd MMM yyyy · h:mm a",
            )}
          </Text>

          <View className="mt-4 flex-row flex-wrap gap-2">
            <View className="rounded-full border border-border bg-elevated px-3 py-1.5">
              <Text className="text-xs font-inter-semibold text-primary-text">
                {formatDurationLabel(session.durationSeconds ?? 0)}
              </Text>
            </View>
            <View className="rounded-full border border-border bg-elevated px-3 py-1.5">
              <Text className="text-xs font-inter-semibold text-primary-text">
                {session.exercises.length} exercises
              </Text>
            </View>
            <View className="rounded-full border border-border bg-elevated px-3 py-1.5">
              <Text className="text-xs font-inter-semibold text-lime">
                {totalCompletedSets} completed sets
              </Text>
            </View>
            <View className="rounded-full border border-border bg-elevated px-3 py-1.5">
              <Text className="text-xs font-inter-semibold uppercase text-muted-text">
                {session.weightUnit}
              </Text>
            </View>
          </View>
        </View>

        {/* Exercise Breakdown */}
        <Text className="mb-3 mt-6 text-xs font-inter-bold uppercase tracking-wider text-muted-text">
          Exercises
        </Text>

        {session.exercises.map((exercise, index) => (
          <View
            key={exercise.id}
            className="mb-3 rounded-2xl border border-border bg-surface p-4"
          >
            <View className="mb-2.5 flex-row items-center justify-between">
              <Text className="flex-1 text-base font-inter-bold text-primary-text">
                {index + 1}. {exercise.exerciseNameSnapshot}
              </Text>
              <Text className="text-xs font-inter-medium text-muted-text">
                Target {exercise.targetSets}×{exercise.targetRepsMin}
                {exercise.targetRepsMax !== exercise.targetRepsMin
                  ? `-${exercise.targetRepsMax}`
                  : ""}
              </Text>
            </View>

            {exercise.sets.map((set) => (
              <View
                key={set.id}
                className="mb-1.5 flex-row items-center justify-between rounded-xl border border-border bg-canvas px-3 py-2"
              >
                <Text className="text-xs font-inter-semibold text-muted-text">
                  Set {set.setNumber}
                </Text>
                <Text className="text-xs font-inter-bold text-primary-text">
                  {set.isCompleted
                    ? `${set.weight ?? 0}${session.weightUnit} × ${set.reps ?? 0}`
                    : "Skipped"}
                </Text>
                <Ionicons
                  name={set.isCompleted ? "checkmark-circle" : "ellipse-outline"}
                  size={16}
                  color={set.isCompleted ? colors.lime : colors.mutedText}
                />
              </View>
            ))}

            {exercise.notes?.trim() ? (
              <View className="mt-2 rounded-xl border border-border bg-elevated px-3 py-2">
                <Text className="text-[10px] font-inter-bold uppercase tracking-wider text-lime">
                  Notes
                </Text>
                <Text className="mt-0.5 text-xs font-inter text-primary-text">
                  {exercise.notes.trim()}
                </Text>
              </View>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
