// src\features\workout\components\screen\WorkoutScreen.tsx
import { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useWorkouts } from "@/features/workout/hooks/useWorkouts";
import { WorkoutCard } from "@/features/workout/components/WorkoutCard";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { authClient } from "@/lib/auth/auth-client";
import { workoutService } from "@/features/workout/services/workout.service";
import { profileService } from "@/features/profile/services/profile.service";

export default function WorkoutsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { data: session, isPending: isSessionPending } = authClient.useSession();
  const [storedUserId, setStoredUserId] = useState<string | null>(null);
  const [isStoredUserIdLoading, setIsStoredUserIdLoading] = useState(true);

  useEffect(() => {
    profileService
      .getStoredUserId()
      .then(setStoredUserId)
      .finally(() => setIsStoredUserIdLoading(false));
  }, []);

  const userId = session?.user?.id ?? storedUserId ?? "";
  const { data: workouts = [], isLoading, refetch, isRefetching } = useWorkouts(
    userId,
  );

  const handleCreateWorkout = () => {
    router.push("/workout-builder/create");
  };

  const handleSelectWorkout = (workoutId: string) => {
    router.push({ pathname: "/workouts/[id]", params: { id: workoutId } });
  };

  const handleWorkoutOptions = (workoutId: string, workoutName: string) => {
    Alert.alert(workoutName, "What would you like to do?", [
      { text: "Edit", onPress: () => router.push(`/workout-builder/${workoutId}`) },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Alert.alert("Delete workout?", "This workout will be removed from your list.", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Delete",
              style: "destructive",
              onPress: async () => {
                if (!userId) return;
                await workoutService.deleteWorkout(userId, workoutId);
                await refetch();
              },
            },
          ]);
        },
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  return (
    <View
      className="flex-1 bg-canvas px-5"
      style={{ paddingTop: insets.top + 12 }}
    >
      {/* Header Section */}
      <View className="flex-row items-center justify-between mb-6">
        <View>
          <Text className="text-primary-text text-3xl font-extrabold tracking-tight">
            Your workouts
          </Text>
          <Text className="text-muted-text text-sm font-medium mt-1">
            Repeat the plan, not the notes.
          </Text>
        </View>

        {/* Plus (+) Create Button */}
        <Pressable
          onPress={handleCreateWorkout}
          className="w-10 h-10 rounded-full bg-elevated border border-border items-center justify-center active:bg-surface"
        >
          <Text className="text-lime font-bold text-xl leading-5 mb-0.5">
            +
          </Text>
        </Pressable>
      </View>

      {/* Main Workouts List */}
      {isStoredUserIdLoading || (isSessionPending && !storedUserId) || isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.lime} />
        </View>
      ) : (
        <FlatList
          data={workouts}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.lime}
            />
          }
          renderItem={({ item }) => (
            <WorkoutCard
              workout={item}
              onPress={handleSelectWorkout}
              onOptionsPress={(id) => handleWorkoutOptions(id, item.name)}
            />
          )}
          ListEmptyComponent={
            <View className="items-center justify-center py-20 px-4">
              <View className="w-16 h-16 rounded-2xl bg-surface border border-border items-center justify-center mb-4">
                <Text className="text-lime text-2xl font-black">⚡</Text>
              </View>
              <Text className="text-primary-text font-bold text-lg text-center mb-1">
                No workouts built yet
              </Text>
              <Text className="text-muted-text text-sm text-center mb-6 max-w-[240px]">
                Create your routine with target sets and reps for easy logging.
              </Text>
              <Pressable
                onPress={handleCreateWorkout}
                className="bg-lime px-6 py-3 rounded-full active:opacity-90"
              >
                <Text className="text-lime-foreground font-bold text-sm">
                  Create First Workout
                </Text>
              </Pressable>
            </View>
          }
        />
      )}
    </View>
  );
}
