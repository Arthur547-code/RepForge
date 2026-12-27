// src/features/auth/components/SignOutButton.tsx

import { Alert, Text } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { syncQueueRepository } from "@/sync/queue/sync-queue.repository";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import { useSignOutMutation } from "../hooks/useAuthMutations";

interface SignOutButtonProps {
  userId?: string;
  className?: string;
}

export function SignOutButton({ userId, className }: SignOutButtonProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { mutateAsync: signOutAsync, isPending } = useSignOutMutation();

  const performSignOut = async () => {
    if (isPending) return;
    try {
      await signOutAsync();
      queryClient.clear();
      router.replace("/(auth)/sign-in");
    } catch {
      Alert.alert("Sign out failed", "Please check your connection and retry.");
    }
  };

  const handleSignOutPress = async () => {
    if (isPending) return;

    let pendingCount = 0;
    if (userId) {
      try {
        pendingCount = await syncQueueRepository.getUnsyncedCount(userId);
      } catch {
        Alert.alert(
          "Cannot verify sync status",
          "Unable to check for unsynced local data right now. Please try again.",
        );
        return;
      }
    }

    if (pendingCount > 0) {
      Alert.alert(
        "Unsynced Changes",
        `You have ${pendingCount} unsynced ${
          pendingCount === 1 ? "change" : "changes"
        }. Signing out before syncing may lose them.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Sign Out Anyway",
            style: "destructive",
            onPress: () => void performSignOut(),
          },
        ],
      );
      return;
    }

    Alert.alert("Sign Out", "Are you sure you want to sign out of RepForge?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: () => void performSignOut(),
      },
    ]);
  };

  return (
    <Button
      disabled={isPending}
      loading={isPending}
      variant="secondary"
      className={
        className ??
        "ml-2 h-12 self-start rounded-xl border-destructive/30 bg-destructive/10 px-4"
      }
      onPress={() => void handleSignOutPress()}
    >
      <Ionicons name="log-out-outline" size={18} color={colors.destructive} />
      <Text className="ml-2 font-inter-semibold text-sm text-destructive">
        {isPending ? "Signing Out..." : "Sign Out"}
      </Text>
    </Button>
  );
}

export default SignOutButton;
