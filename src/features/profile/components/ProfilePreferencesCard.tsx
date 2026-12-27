// src/features/profile/components/ProfilePreferencesCard.tsx

import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import {
  EXPERIENCE_OPTIONS,
  GENDER_OPTIONS,
  getPreferenceLabel,
  GOAL_OPTIONS,
  type EditableProfileField,
} from "../constants/profile-options";
import type { ProfileInput } from "../schema/profile.schema";

interface ProfilePreferencesCardProps {
  profile: ProfileInput | null | undefined;
  isUpdating: boolean;
  onWeightUnitChange: (unit: ProfileInput["weightUnit"]) => void;
  onEditField: (field: EditableProfileField) => void;
}

export function ProfilePreferencesCard({
  profile,
  isUpdating,
  onWeightUnitChange,
  onEditField,
}: ProfilePreferencesCardProps) {
  const { colors } = useAppTheme();

  const preferenceRows: {
    field: EditableProfileField;
    label: string;
    value: string;
    isLast?: boolean;
  }[] = [
    {
      field: "trainingGoal",
      label: "Training Goal",
      value: getPreferenceLabel(GOAL_OPTIONS, profile?.trainingGoal),
    },
    {
      field: "experienceLevel",
      label: "Experience Level",
      value: getPreferenceLabel(EXPERIENCE_OPTIONS, profile?.experienceLevel),
    },
    {
      field: "gender",
      label: "Gender",
      value: getPreferenceLabel(GENDER_OPTIONS, profile?.gender),
      isLast: true,
    },
  ];

  return (
    <View>
      <Text className="mb-2.5 text-xs font-inter-bold uppercase tracking-wider text-muted-text">
        Training Preferences
      </Text>
      <View className="overflow-hidden rounded-2xl border border-border bg-surface">
        {/* Weight Unit Toggle */}
        <View className="flex-row items-center justify-between border-b border-border px-4 py-3.5">
          <View className="flex-1 pr-3">
            <Text className="text-sm font-inter-semibold text-primary-text">
              Weight Unit
            </Text>
            <Text className="mt-0.5 text-xs font-inter text-muted-text">
              Used for new workout sessions
            </Text>
          </View>

          <View className="flex-row rounded-xl border border-border bg-canvas p-1">
            {(["kg", "lb"] as const).map((unit) => {
              const isActive = profile?.weightUnit === unit;
              return (
                <Pressable
                  key={unit}
                  disabled={!profile || isUpdating}
                  onPress={() => onWeightUnitChange(unit)}
                  className={`rounded-lg px-3.5 py-1.5 ${
                    isActive ? "bg-lime" : "bg-transparent"
                  }`}
                >
                  <Text
                    className={`text-xs font-inter-bold uppercase ${
                      isActive ? "text-lime-foreground" : "text-muted-text"
                    }`}
                  >
                    {unit}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {preferenceRows.map((row) => (
          <Pressable
            key={row.field}
            disabled={!profile}
            onPress={() => onEditField(row.field)}
            className={`flex-row items-center justify-between px-4 py-3.5 active:opacity-80 ${
              row.isLast ? "" : "border-b border-border"
            }`}
          >
            <Text className="text-sm font-inter-semibold text-primary-text">
              {row.label}
            </Text>
            <View className="flex-row items-center gap-1.5">
              <Text className="text-sm font-inter-medium text-muted-text">
                {row.value}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={colors.mutedText}
              />
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
