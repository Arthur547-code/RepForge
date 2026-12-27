// src/features/profile/components/ProfileIdentityCard.tsx

import { useMemo, useState } from "react";
import { Image, Text, View } from "react-native";
import {
  EXPERIENCE_OPTIONS,
  getPreferenceLabel,
  GOAL_OPTIONS,
} from "../constants/profile-options";
import type { ProfileInput } from "../schema/profile.schema";

interface ProfileIdentityCardProps {
  displayName: string;
  displayEmail: string;
  displayImage?: string | null;
  profile: Pick<ProfileInput, "trainingGoal" | "experienceLevel"> | null | undefined;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileIdentityCard({
  displayName,
  displayEmail,
  displayImage,
  profile,
}: ProfileIdentityCardProps) {
  const initials = useMemo(() => getInitials(displayName), [displayName]);
  const [failedImageUri, setFailedImageUri] = useState<string | null>(null);

  const showImage = Boolean(displayImage && failedImageUri !== displayImage);

  return (
    <View className="rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row items-center gap-3.5">
        {showImage ? (
          <Image
            source={{ uri: displayImage as string }}
            className="h-14 w-14 rounded-2xl bg-canvas"
            resizeMode="cover"
            onError={() => setFailedImageUri(displayImage ?? null)}
          />
        ) : (
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-lime">
            <Text className="text-lg font-inter-bold text-lime-foreground">
              {initials}
            </Text>
          </View>
        )}

        <View className="flex-1">
          <Text
            numberOfLines={1}
            className="text-lg font-inter-bold text-primary-text"
          >
            {displayName}
          </Text>
          <Text
            numberOfLines={1}
            className="mt-0.5 text-xs font-inter-medium text-muted-text"
          >
            {displayEmail}
          </Text>

          {profile ? (
            <View className="mt-2 flex-row flex-wrap gap-1.5">
              <View className="rounded-full border border-lime/40 bg-lime/10 px-2.5 py-0.5">
                <Text className="text-[11px] font-inter-semibold text-lime">
                  {getPreferenceLabel(GOAL_OPTIONS, profile.trainingGoal)}
                </Text>
              </View>
              <View className="rounded-full border border-border bg-canvas px-2.5 py-0.5">
                <Text className="text-[11px] font-inter-semibold text-muted-text">
                  {getPreferenceLabel(
                    EXPERIENCE_OPTIONS,
                    profile.experienceLevel,
                  )}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
