// src/features/profile/screens/ProfileScreen.tsx

import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import NetInfo from "@react-native-community/netinfo";
import { useQueryClient } from "@tanstack/react-query";
import { SignOutButton } from "@/features/auth/components/SignOutButton";
import { authClient } from "@/lib/auth/auth-client";
import { syncEngine } from "@/sync/sync-engine/sync-engine";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { ProfileIdentityCard } from "../components/ProfileIdentityCard";
import {
  ProfilePreferenceModal,
  type PreferenceOption,
} from "../components/ProfilePreferenceModal";
import { ProfilePreferencesCard } from "../components/ProfilePreferencesCard";
import { ProfileSyncCard } from "../components/ProfileSyncCard";
import {
  EXPERIENCE_OPTIONS,
  GENDER_OPTIONS,
  GOAL_OPTIONS,
  type EditableProfileField,
} from "../constants/profile-options";
import {
  PROFILE_KEY,
  UNSYNCED_COUNT_KEY,
  useProfile,
  useUnsyncedCount,
  useUpdateProfile,
} from "../hooks/useProfileMutations";
import type { ProfileInput } from "../schema/profile.schema";
import { profileService } from "../services/profile.service";

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const { data: session, isPending: isSessionPending } = authClient.useSession();
  const [storedUserId, setStoredUserId] = useState<string | null>(null);
  const [isStoredUserIdLoading, setIsStoredUserIdLoading] = useState(true);
  const [activeField, setActiveField] = useState<EditableProfileField | null>(
    null,
  );
  const [isManualSyncing, setIsManualSyncing] = useState(false);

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
  const { data: profile, isLoading: isProfileLoading } = useProfile(
    userId || undefined,
  );
  const { data: unsyncedCount = 0, refetch: refetchUnsyncedCount } =
    useUnsyncedCount(userId || undefined);
  const updateProfile = useUpdateProfile(userId);

  const displayName = session?.user?.name?.trim() || "RepForge Athlete";
  const displayEmail = session?.user?.email?.trim() || "Offline mode";
  const displayImage = session?.user?.image?.trim() || null;

  const handleWeightUnitChange = (unit: ProfileInput["weightUnit"]) => {
    if (!userId || !profile || profile.weightUnit === unit) return;
    updateProfile.mutate(
      { weightUnit: unit },
      {
        onError: () => {
          Alert.alert("Update failed", "Could not update weight unit.");
        },
      },
    );
  };

  const handleSelectPreference = (value: string) => {
    if (!userId || !activeField) return;

    const patch: Partial<ProfileInput> =
      activeField === "trainingGoal"
        ? { trainingGoal: value as ProfileInput["trainingGoal"] }
        : activeField === "experienceLevel"
          ? { experienceLevel: value as ProfileInput["experienceLevel"] }
          : { gender: value as ProfileInput["gender"] };

    updateProfile.mutate(patch, {
      onSuccess: () => setActiveField(null),
      onError: () => {
        Alert.alert("Update failed", "Could not save your preference.");
      },
    });
  };

  const handleSyncNow = async () => {
    if (!userId || isManualSyncing) return;

    const netState = await NetInfo.fetch();
    if (!netState.isConnected || netState.isInternetReachable === false) {
      Alert.alert(
        "You're offline",
        "Connect to the internet to sync your pending changes.",
      );
      return;
    }

    setIsManualSyncing(true);
    try {
      const result = await syncEngine.retryFailed();
      await Promise.all([
        refetchUnsyncedCount(),
        queryClient.invalidateQueries({ queryKey: [PROFILE_KEY, userId] }),
        queryClient.invalidateQueries({
          queryKey: [UNSYNCED_COUNT_KEY, userId],
        }),
      ]);

      if (result.errors > 0) {
        Alert.alert(
          "Partial sync",
          "Some items could not sync yet and will retry automatically.",
        );
      }
    } catch {
      Alert.alert("Sync failed", "Unable to sync right now. Try again later.");
    } finally {
      setIsManualSyncing(false);
    }
  };

  const modalConfig = useMemo(() => {
    if (activeField === "trainingGoal") {
      return {
        title: "Training Goal",
        options: GOAL_OPTIONS,
        selectedValue: profile?.trainingGoal,
      };
    }
    if (activeField === "experienceLevel") {
      return {
        title: "Experience Level",
        options: EXPERIENCE_OPTIONS,
        selectedValue: profile?.experienceLevel,
      };
    }
    if (activeField === "gender") {
      return {
        title: "Gender",
        options: GENDER_OPTIONS,
        selectedValue: profile?.gender,
      };
    }
    return null;
  }, [activeField, profile]);

  const isLoading =
    isStoredUserIdLoading ||
    (isSessionPending && !storedUserId) ||
    (isProfileLoading && !profile);

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top + 12 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}
      >
        <View className="mb-5">
          <Text className="text-3xl font-inter-bold tracking-tight text-primary-text">
            Profile
          </Text>
          <Text className="mt-1 text-sm font-inter-medium text-muted-text">
            Training preferences, sync status, and account.
          </Text>
        </View>

        {isLoading ? (
          <View className="items-center justify-center py-20">
            <ActivityIndicator size="large" color={colors.lime} />
          </View>
        ) : (
          <View className="gap-5">
            <ProfileIdentityCard
              displayName={displayName}
              displayEmail={displayEmail}
              displayImage={displayImage}
              profile={profile}
            />

            <ProfilePreferencesCard
              profile={profile}
              isUpdating={updateProfile.isPending}
              onWeightUnitChange={handleWeightUnitChange}
              onEditField={setActiveField}
            />

            <ProfileSyncCard
              unsyncedCount={unsyncedCount}
              isSyncing={isManualSyncing}
              disabled={!userId}
              onSyncNow={() => void handleSyncNow()}
            />

            <View>
              <Text className="mb-2.5 text-xs font-inter-bold uppercase tracking-wider text-muted-text">
                Account
              </Text>
              <SignOutButton
                userId={userId || undefined}
                className="h-12 w-full rounded-2xl border border-red-500/30 bg-red-500/10"
              />
            </View>
          </View>
        )}
      </ScrollView>

      {modalConfig ? (
        <ProfilePreferenceModal
          visible={!!modalConfig}
          title={modalConfig.title}
          options={modalConfig.options as PreferenceOption<string>[]}
          selectedValue={modalConfig.selectedValue}
          isSaving={updateProfile.isPending}
          onSelect={handleSelectPreference}
          onClose={() => setActiveField(null)}
        />
      ) : null}
    </View>
  );
}
