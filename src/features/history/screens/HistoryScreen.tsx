// src/features/history/screens/HistoryScreen.tsx

import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { authClient } from "@/lib/auth/auth-client";
import { profileService } from "@/features/profile/services/profile.service";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { HistorySessionCard } from "../components/HistorySessionCard";
import {
  fetchSessionForCopy,
  useHistoryList,
  useHistoryResume,
  useRehydrateHistory,
} from "../hooks/useHistory";
import {
  formatAllSessionsForCopy,
  formatSessionForCopy,
} from "../utils/format-history-copy";

export function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { data: session, isPending: isSessionPending } = authClient.useSession();
  const [storedUserId, setStoredUserId] = useState<string | null>(null);
  const [isStoredUserIdLoading, setIsStoredUserIdLoading] = useState(true);
  const [isCopyingAll, setIsCopyingAll] = useState(false);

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
  const {
    data: history = [],
    isLoading,
    refetch,
    isRefetching,
  } = useHistoryList(userId || undefined);
  const rehydrateHistory = useRehydrateHistory(userId);
  const resumeWorkout = useHistoryResume(userId);

  useEffect(() => {
    if (!userId) return;
    rehydrateHistory.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleRefresh = async () => {
    const didSync = await rehydrateHistory.mutateAsync().catch(() => false);
    if (!didSync) {
      await refetch();
    }
  };

  const handleCopySession = async (sessionId: string) => {
    try {
      const fullSession = await fetchSessionForCopy(sessionId);
      if (!fullSession) return;
      await Clipboard.setStringAsync(formatSessionForCopy(fullSession));
      Alert.alert("Copied", "Workout log copied to clipboard.");
    } catch {
      Alert.alert("Copy failed", "Unable to copy workout log.");
    }
  };

  const handleCopyAll = async () => {
    if (history.length === 0 || isCopyingAll) return;
    setIsCopyingAll(true);
    try {
      const loaded = await Promise.all(
        history.map((item) => fetchSessionForCopy(item.id)),
      );
      const fullSessions = loaded.filter(
        (session): session is NonNullable<typeof session> => session !== null,
      );
      if (fullSessions.length === 0) return;
      await Clipboard.setStringAsync(formatAllSessionsForCopy(fullSessions));
      Alert.alert("Copied", "All workout logs copied to clipboard.");
    } catch {
      Alert.alert("Copy failed", "Unable to copy workout history.");
    } finally {
      setIsCopyingAll(false);
    }
  };

  const handleResumeToday = async (sessionId: string) => {
    try {
      const resumed = await resumeWorkout.mutateAsync(sessionId);
      router.push(`/active-workout/${resumed.id}` as Href);
    } catch (error) {
      Alert.alert(
        "Cannot resume workout",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  return (
    <View
      className="flex-1 bg-canvas px-5"
      style={{ paddingTop: insets.top + 12 }}
    >
      {/* Header */}
      <View className="mb-5 flex-row items-center justify-between">
        <View>
          <Text className="text-3xl font-inter-bold tracking-tight text-primary-text">
            Workout History
          </Text>
          <Text className="mt-1 text-sm font-inter-medium text-muted-text">
            Every completed session, saved offline.
          </Text>
        </View>

        {history.length > 0 ? (
          <Pressable
            onPress={() => void handleCopyAll()}
            disabled={isCopyingAll}
            hitSlop={8}
            accessibilityLabel="Copy all workout history"
            className="flex-row items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 active:opacity-80"
          >
            <Ionicons name="copy-outline" size={15} color={colors.lime} />
            <Text className="text-xs font-inter-bold text-primary-text">
              {isCopyingAll ? "Copying..." : "Copy All"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {isStoredUserIdLoading || (isSessionPending && !storedUserId) || isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.lime} />
        </View>
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 110 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching || rehydrateHistory.isPending}
              onRefresh={() => void handleRefresh()}
              tintColor={colors.lime}
            />
          }
          renderItem={({ item }) => (
            <HistorySessionCard
              session={item}
              onPress={(id) => router.push(`/history/${id}` as Href)}
              onCopyPress={(id) => void handleCopySession(id)}
              onResumePress={(id) => void handleResumeToday(id)}
            />
          )}
          ListEmptyComponent={
            <View className="items-center justify-center px-4 py-20">
              <View className="mb-4 h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface">
                <Ionicons
                  name="calendar-outline"
                  size={28}
                  color={colors.lime}
                />
              </View>
              <Text className="mb-1 text-center text-lg font-inter-bold text-primary-text">
                No completed workouts yet
              </Text>
              <Text className="mb-6 max-w-[250px] text-center text-sm font-inter text-muted-text">
                Finish your first workout session to see it logged here.
              </Text>
              <Pressable
                onPress={() => router.push("/(app)/(tabs)/workouts")}
                className="rounded-full bg-lime px-6 py-3 active:opacity-85"
              >
                <Text className="text-sm font-inter-bold text-lime-foreground">
                  Go to Workouts
                </Text>
              </Pressable>
            </View>
          }
        />
      )}
    </View>
  );
}
