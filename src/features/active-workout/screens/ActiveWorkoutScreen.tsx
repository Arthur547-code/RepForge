// src/features/active-workout/screens/ActiveWorkoutScreen.tsx

import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { authClient } from "@/lib/auth/auth-client";
import { profileService } from "@/features/profile/services/profile.service";
import { WorkoutExercisePicker } from "@/features/workout/components/WorkoutExercisePicker";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { ExerciseNotesSheet } from "../components/ExerciseNotesSheet";
import { MiniRestTimerBox } from "../components/MiniRestTimerBox";
import { RestTimerOverlay } from "../components/RestTimerOverlay";
import { SessionExerciseCard } from "../components/SessionExerciseCard";
import {
  usePreviousPerformance,
  useSessionMutations,
  useWorkoutSession,
} from "../hooks/useActiveWorkout";
import { useRestTimer } from "../hooks/useRestTimer";
import type {
  UpdateSetInput,
  WorkoutSessionExerciseInput,
} from "../schema/active-workout.schema";

interface ActiveWorkoutScreenProps {
  sessionId: string;
}

function formatElapsedTime(startedAt: Date, nowMs: number): string {
  const totalSeconds = Math.max(
    0,
    Math.floor((nowMs - startedAt.getTime()) / 1000), // Convert milliseconds to seconds
  );
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function ActiveWorkoutScreen({ sessionId }: ActiveWorkoutScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { data: authSession } = authClient.useSession();
  const [storedUserId, setStoredUserId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [notesExercise, setNotesExercise] =
    useState<WorkoutSessionExerciseInput | null>(null);

  useEffect(() => {
    profileService.getStoredUserId().then(setStoredUserId);
  }, []);

  const userId = authSession?.user?.id ?? storedUserId ?? "";
  const { data: session, isLoading } = useWorkoutSession(sessionId);

  const exerciseIds = useMemo(
    () => session?.exercises.map((exercise) => exercise.exerciseId) ?? [],
    [session],
  );
  const { data: previousPerformance = {} } = usePreviousPerformance(
    userId || undefined,
    exerciseIds,
    session?.id,
  );

  const mutations = useSessionMutations(sessionId, userId);
  const restTimer = useRestTimer();

  useEffect(() => {
    if (!session || session.status !== "in_progress") return;
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [session]);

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

  const handleToggleSetDone = async (setId: string, input?: UpdateSetInput) => {
    try {
      const result = await mutations.toggleSetDone.mutateAsync({
        setId,
        input,
      });
      if (result.set.isCompleted && result.exerciseRestSeconds > 0) {
        await restTimer.start(result.exerciseRestSeconds);
      }
    } catch (error) {
      Alert.alert(
        "Unable to update set",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const executeFinishWorkout = async () => {
    try {
      await restTimer.skip();
      await mutations.finishWorkout.mutateAsync();
      router.back();
    } catch (error) {
      Alert.alert(
        "Unable to finish workout",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const executeDiscardWorkout = async () => {
    try {
      await restTimer.skip();
      await mutations.discardWorkout.mutateAsync();
      router.back();
    } catch (error) {
      Alert.alert(
        "Unable to discard workout",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const handleFinishWorkout = () => {
    const allSets = session.exercises.flatMap((exercise) => exercise.sets);
    const completedCount = allSets.filter((set) => set.isCompleted).length;
    const filledUncheckedCount = allSets.filter(
      (set) =>
        !set.isCompleted &&
        set.weight !== null &&
        set.reps !== null &&
        set.reps > 0,
    ).length;

    if (completedCount === 0) {
      Alert.alert(
        "No sets completed",
        "Mark at least 1 set as done before finishing your workout, or discard this session.",
        [
          {
            text: "Discard Workout",
            style: "destructive",
            onPress: () => void executeDiscardWorkout(),
          },
          { text: "Keep training", style: "cancel" },
        ],
      );
      return;
    }

    if (filledUncheckedCount > 0) {
      Alert.alert(
        "Unchecked sets",
        `You have ${filledUncheckedCount} set${filledUncheckedCount === 1 ? "" : "s"} with weight & reps entered that ${filledUncheckedCount === 1 ? "is" : "are"} not marked Done. Only checked sets are saved to performance history.`,
        [
          { text: "Keep training", style: "cancel" },
          {
            text: "Finish anyway",
            onPress: () => void executeFinishWorkout(),
          },
        ],
      );
      return;
    }

    Alert.alert(
      "Finish workout?",
      "Are you sure you want to finish this workout session? You can still resume it later today if needed.",
      [
        { text: "Keep training", style: "cancel" },
        {
          text: "Finish Workout",
          onPress: () => void executeFinishWorkout(),
        },
      ],
    );
  };

  const elapsedLabel =
    session.status === "completed" && session.durationSeconds !== null
      ? formatElapsedTime(
          new Date(0),
          session.durationSeconds * 1000,
        )
      : formatElapsedTime(session.startedAt, nowMs);

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      {/* Sticky Active Workout Header */}
      <View className="flex-row items-center justify-between border-b border-border px-5 py-3.5">
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityLabel="Leave active workout screen"
          className="mr-3 h-9 w-9 items-center justify-center rounded-full border border-border bg-surface"
        >
          <Ionicons name="chevron-down" size={20} color={colors.primaryText} />
        </Pressable>

        <View className="flex-1 pr-3">
          <Text
            className="text-base font-inter-bold text-primary-text"
            numberOfLines={1}
          >
            {session.workoutNameSnapshot}
          </Text>
          <View className="mt-0.5 flex-row items-center gap-2">
            <Text className="text-xs font-inter-semibold text-lime">
              {elapsedLabel}
            </Text>
            <View className="rounded bg-elevated px-1.5 py-0.5">
              <Text className="text-[10px] font-inter-bold uppercase text-muted-text">
                {session.weightUnit}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          disabled={mutations.finishWorkout.isPending}
          onPress={handleFinishWorkout}
          className="rounded-xl bg-lime px-4 py-2.5 active:opacity-85 disabled:opacity-50"
        >
          <Text className="text-xs font-inter-bold text-lime-foreground">
            {mutations.finishWorkout.isPending ? "Saving..." : "Finish"}
          </Text>
        </Pressable>
      </View>

      {/* Exercises & Set Logging */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 16,
            paddingBottom: Math.max(insets.bottom, 24) + 96,
          }}
        >
          {session.exercises.map((exercise, index) => (
            <SessionExerciseCard
              key={exercise.id}
              exercise={exercise}
              weightUnit={session.weightUnit}
              previousSets={previousPerformance[exercise.exerciseId]}
              defaultExpanded={index === 0}
              onUpdateSet={(setId, input) =>
                mutations.updateSet.mutate({ setId, input })
              }
              onToggleSetDone={handleToggleSetDone}
              onAddSet={(sessionExerciseId) =>
                mutations.addSet.mutate(sessionExerciseId)
              }
              onRemoveSet={(setId) => mutations.removeSet.mutate(setId)}
              onRemoveExercise={(sessionExerciseId) =>
                mutations.removeExercise.mutate(sessionExerciseId)
              }
              onOpenNotes={setNotesExercise}
            />
          ))}

          {/* Add Exercise Mid-Session */}
          <Pressable
            onPress={() => setIsPickerVisible(true)}
            className="mt-2 h-12 flex-row items-center justify-center gap-2 rounded-2xl border border-border bg-surface active:opacity-80"
          >
            <Ionicons name="add-circle-outline" size={18} color={colors.lime} />
            <Text className="text-xs font-inter-bold text-primary-text">
              Add Exercise
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Floating Right-Side Mini Rest Timer Box */}
      <MiniRestTimerBox
        visible={restTimer.isRunning && restTimer.isMinimized}
        formattedTime={restTimer.formattedTime}
        bottomOffset={Math.max(insets.bottom, 16) + 12}
        onPress={restTimer.expand}
      />

      {/* Full Rest Timer Overlay */}
      <RestTimerOverlay
        visible={restTimer.isRunning && !restTimer.isMinimized}
        formattedTime={restTimer.formattedTime}
        progress={restTimer.progress}
        onAdjust={(delta) => void restTimer.adjust(delta)}
        onSkip={() => void restTimer.skip()}
        onReturnToWorkout={restTimer.minimize}
      />

      {/* Tap / Hold Exercise Notes Sheet */}
      <ExerciseNotesSheet
        exercise={notesExercise}
        onClose={() => setNotesExercise(null)}
        onSave={(sessionExerciseId, notes) =>
          mutations.updateExerciseNotes.mutate({ sessionExerciseId, notes })
        }
      />

      {/* Reuse WorkoutExercisePicker for adding exercises mid-session */}
      <WorkoutExercisePicker
        key={isPickerVisible ? "active-picker-open" : "active-picker-closed"}
        visible={isPickerVisible}
        selectedIds={exerciseIds}
        onClose={() => setIsPickerVisible(false)}
        onDone={async (selectedExercises) => {
          setIsPickerVisible(false);
          for (const exercise of selectedExercises) {
            await mutations.addExercise.mutateAsync({
              exerciseId: exercise.id,
              exerciseNameSnapshot: exercise.name,
              targetSets: exercise.sets,
              targetRepsMin: exercise.repsMin,
              targetRepsMax: exercise.repsMax,
              restSeconds: exercise.rest,
            });
          }
        }}
      />
    </View>
  );
}
