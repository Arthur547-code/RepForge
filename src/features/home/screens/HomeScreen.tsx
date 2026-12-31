// src/features/home/screens/HomeScreen.tsx

import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  useActiveSession,
  useStartEmptyWorkout,
  useStartWorkout,
  useWorkoutHistory,
} from "@/features/active-workout/hooks/useActiveWorkout";
import { useUnsyncedCount } from "@/features/profile/hooks/useProfileMutations";
import { profileService } from "@/features/profile/services/profile.service";
import {
  useRehydrateWorkouts,
  useWorkouts,
} from "@/features/workout/hooks/useWorkouts";
import { authClient } from "@/lib/auth/auth-client";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { HomeActiveBanner } from "../components/HomeActiveBanner";
import { HomeLastWorkoutCard } from "../components/HomeLastWorkoutCard";
import { HomeQuickStartCard } from "../components/HomeQuickStartCard";
import { HomeQuickStartModal } from "../components/HomeQuickStartModal";
import { HomeQuickStartSection } from "../components/HomeQuickStartSection";
import { HomeStatsRow } from "../components/HomeStatsRow";
import { computeWeeklyStats, getGreeting } from "../utils/home-stats";

export function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const { data: session, isPending: isSessionPending } = authClient.useSession();
  const [storedUserId, setStoredUserId] = useState<string | null>(null);
  const [isStoredUserIdLoading, setIsStoredUserIdLoading] = useState(true);
  const [startingWorkoutId, setStartingWorkoutId] = useState<string | null>(
    null,
  );
  const [isQuickStartModalOpen, setIsQuickStartModalOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    profileService
      .getStoredUserId()
      .then((id) => {
        if (isMounted) setStoredUserId(id);
      })
      .catch(() => {
        if (isMounted) setStoredUserId(null);
      })
      .finally(() => {
        if (isMounted) setIsStoredUserIdLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const userId = session?.user?.id ?? storedUserId ?? "";
  const { data: unsyncedCount, isPending: isSyncStatusLoading } =
    useUnsyncedCount(userId || undefined);
  const { data: activeSession } = useActiveSession(userId || undefined);
  const { data: workouts = [], isLoading: isWorkoutsLoading } =
    useWorkouts(userId);
  const rehydrateWorkouts = useRehydrateWorkouts(userId);

  useEffect(() => {
    if (!userId) return;
    rehydrateWorkouts.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  const { data: history = [], isLoading: isHistoryLoading } = useWorkoutHistory(
    userId || undefined,
  );
  const startWorkout = useStartWorkout(userId);
  const startEmptyWorkout = useStartEmptyWorkout(userId);

  const greeting = useMemo(() => getGreeting(), []);
  const displayName = session?.user?.name?.trim() || "Athlete";
  const weeklyStats = useMemo(() => computeWeeklyStats(history), [history]);
  const lastSession = history[0] ?? null;
  const isSyncUnknown =
    !userId || isSyncStatusLoading || unsyncedCount === undefined;
  const isSynced = !isSyncUnknown && unsyncedCount === 0;

  const handleQuickStart = async (workoutName: string): Promise<boolean> => {
    if (!userId || startEmptyWorkout.isPending) return false;
    try {
      const started = await startEmptyWorkout.mutateAsync(workoutName);
      setIsQuickStartModalOpen(false);
      router.push(`/active-workout/${started.id}` as Href);
      return true;
    } catch (error) {
      Alert.alert(
        "Cannot start workout",
        error instanceof Error ? error.message : "Please try again.",
      );
      return false;
    }
  };

  const handleStartWorkout = async (workoutId: string) => {
    if (!userId || startingWorkoutId) return;
    setStartingWorkoutId(workoutId);
    try {
      const started = await startWorkout.mutateAsync(workoutId);
      router.push(`/active-workout/${started.id}` as Href);
    } catch (error) {
      Alert.alert(
        "Cannot start workout",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setStartingWorkoutId(null);
    }
  };

  const isLoading =
    isStoredUserIdLoading ||
    (isSessionPending && !storedUserId) ||
    isWorkoutsLoading ||
    isHistoryLoading;

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top + 12 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}
      >
        {/* Greeting Header + Synced Status */}
        <View className="mb-5 flex-row items-start justify-between gap-3">
          <View className="flex-1">
            <Text className="text-sm font-inter-medium text-muted-text">
              {greeting}
            </Text>
            <Text
              numberOfLines={1}
              className="mt-0.5 text-3xl font-inter-bold tracking-tight text-primary-text"
            >
              {displayName}
            </Text>
            <Text className="mt-1 text-xs font-inter text-muted-text">
              Your plan is ready when you are.
            </Text>
          </View>

          <Pressable
            onPress={() => router.push("/(app)/(tabs)/profile")}
            hitSlop={8}
            className={`mt-1 flex-row items-center gap-1.5 rounded-full border px-3 py-1.5 ${
              isSynced
                ? "border-lime/30 bg-lime/15"
                : "border-border bg-surface"
            }`}
          >
            <Ionicons
              name={
                isSyncUnknown
                  ? "sync-outline"
                  : isSynced
                    ? "checkmark"
                    : "cloud-upload-outline"
              }
              size={12}
              color={isSynced ? colors.lime : colors.primaryText}
            />
            <Text
              className={`text-[11px] font-inter-bold uppercase tracking-wider ${
                isSynced ? "text-lime" : "text-primary-text"
              }`}
            >
              {isSyncUnknown
                ? "Sync..."
                : isSynced
                  ? "Synced"
                  : `${unsyncedCount} Pending`}
            </Text>
          </Pressable>
        </View>

        {isLoading ? (
          <View className="items-center justify-center py-20">
            <ActivityIndicator size="large" color={colors.lime} />
          </View>
        ) : (
          <View className="gap-5">
            <HomeStatsRow stats={weeklyStats} />

            {activeSession ? (
              <HomeActiveBanner
                session={activeSession}
                onResume={(id) =>
                  router.push(`/active-workout/${id}` as Href)
                }
              />
            ) : (
              <HomeQuickStartCard
                isStarting={startEmptyWorkout.isPending}
                onQuickStart={() => setIsQuickStartModalOpen(true)}
              />
            )}

            <HomeQuickStartSection
              workouts={workouts}
              startingWorkoutId={startingWorkoutId}
              hasActiveSession={Boolean(activeSession)}
              onStartWorkout={(id) => void handleStartWorkout(id)}
              onOpenWorkout={(id) => router.push(`/workouts/${id}` as Href)}
              onSeeAll={() => router.push("/(app)/(tabs)/workouts")}
              onCreateWorkout={() => router.push("/workout-builder/create")}
            />

            {lastSession ? (
              <HomeLastWorkoutCard
                session={lastSession}
                onPress={(id) => router.push(`/history/${id}` as Href)}
                onSeeHistory={() => router.push("/(app)/(tabs)/history")}
              />
            ) : null}
          </View>
        )}
      </ScrollView>

      <HomeQuickStartModal
        visible={isQuickStartModalOpen}
        isStarting={startEmptyWorkout.isPending}
        onStart={(name) => handleQuickStart(name)}
        onClose={() => setIsQuickStartModalOpen(false)}
      />
    </View>
  );
}
