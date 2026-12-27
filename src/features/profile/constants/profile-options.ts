// src/features/profile/constants/profile-options.ts

import type { PreferenceOption } from "../components/ProfilePreferenceModal";
import type { ProfileInput } from "../schema/profile.schema";

export type EditableProfileField =
  | "trainingGoal"
  | "experienceLevel"
  | "gender";

export const GOAL_OPTIONS: PreferenceOption<ProfileInput["trainingGoal"]>[] = [
  { value: "muscle_gain", label: "Muscle Gain", subtitle: "Hypertrophy & size" },
  { value: "strength", label: "Strength", subtitle: "Heavy compound lifts" },
  { value: "fat_loss", label: "Fat Loss", subtitle: "Conditioning & lean mass" },
  {
    value: "general_fitness",
    label: "General Fitness",
    subtitle: "Overall health & consistency",
  },
];

export const EXPERIENCE_OPTIONS: PreferenceOption<
  ProfileInput["experienceLevel"]
>[] = [
  {
    value: "beginner",
    label: "Beginner",
    subtitle: "Less than 1 year of consistent lifting",
  },
  {
    value: "intermediate",
    label: "Intermediate",
    subtitle: "1–3 years of structured training",
  },
  {
    value: "advanced",
    label: "Advanced",
    subtitle: "3+ years of progressive overload",
  },
];

export const GENDER_OPTIONS: PreferenceOption<ProfileInput["gender"]>[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

export function getPreferenceLabel<T extends string>(
  options: PreferenceOption<T>[],
  value: T | undefined,
): string {
  if (!value) return "Not set";
  return options.find((item) => item.value === value)?.label ?? value;
}
