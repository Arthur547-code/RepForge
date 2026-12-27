// src/features/profile/components/ProfileSyncCard.tsx

import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

interface ProfileSyncCardProps {
  unsyncedCount: number;
  isSyncing: boolean;
  disabled: boolean;
  onSyncNow: () => void;
}

export function ProfileSyncCard({
  unsyncedCount,
  isSyncing,
  disabled,
  onSyncNow,
}: ProfileSyncCardProps) {
  const { colors } = useAppTheme();

  return (
    <View>
      <Text className="mb-2.5 text-xs font-inter-bold uppercase tracking-wider text-muted-text">
        Sync & Offline Data
      </Text>
      <View className="rounded-2xl border border-border bg-surface p-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center gap-2.5 pr-3">
            <Ionicons
              name={
                isSyncing
                  ? "sync"
                  : unsyncedCount === 0
                    ? "checkmark-circle"
                    : "cloud-upload-outline"
              }
              size={20}
              color={
                unsyncedCount === 0 && !isSyncing
                  ? colors.lime
                  : colors.primaryText
              }
            />
            <View className="flex-1">
              <Text className="text-sm font-inter-semibold text-primary-text">
                {isSyncing
                  ? "Syncing..."
                  : unsyncedCount === 0
                    ? "All Synced"
                    : `${unsyncedCount} ${
                        unsyncedCount === 1 ? "change" : "changes"
                      } waiting`}
              </Text>
              <Text className="mt-0.5 text-xs font-inter text-muted-text">
                {unsyncedCount === 0
                  ? "Local data matches cloud backup"
                  : "Will auto-sync when online"}
              </Text>
            </View>
          </View>

          <Pressable
            disabled={isSyncing || disabled}
            onPress={onSyncNow}
            className="rounded-xl border border-border bg-canvas px-3.5 py-2 active:opacity-80"
          >
            <Text className="text-xs font-inter-bold text-primary-text">
              {isSyncing ? "Syncing..." : "Sync Now"}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
