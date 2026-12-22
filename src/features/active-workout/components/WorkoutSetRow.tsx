// src/features/active-workout/components/WorkoutSetRow.tsx

import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import type {
  UpdateSetInput,
  WeightUnit,
  WorkoutSetInput,
} from "../schema/active-workout.schema";

interface WorkoutSetRowProps {
  set: WorkoutSetInput;
  weightUnit: WeightUnit;
  onUpdate: (setId: string, input: UpdateSetInput) => void;
  onToggleDone: (setId: string, input?: UpdateSetInput) => void;
}

function parseNonNegativeFloat(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const parsed = Number.parseFloat(trimmed);
  return !Number.isNaN(parsed) && parsed >= 0 ? parsed : null;
}

function parseNonNegativeInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const parsed = Number.parseInt(trimmed, 10);
  return !Number.isNaN(parsed) && parsed >= 0 ? parsed : null;
}

export function WorkoutSetRow({
  set,
  weightUnit,
  onUpdate,
  onToggleDone,
}: WorkoutSetRowProps) {
  const { colors } = useAppTheme();
  const [isWeightFocused, setIsWeightFocused] = useState(false);
  const [isRepsFocused, setIsRepsFocused] = useState(false);
  const [weightText, setWeightText] = useState("");
  const [repsText, setRepsText] = useState("");

  const displayWeight = isWeightFocused
    ? weightText
    : set.weight !== null
      ? String(set.weight)
      : "";
  const displayReps = isRepsFocused
    ? repsText
    : set.reps !== null
      ? String(set.reps)
      : "";

  const commitWeight = () => {
    setIsWeightFocused(false);
    if (set.isCompleted) return;
    const parsed = parseNonNegativeFloat(weightText);
    if (parsed !== set.weight) {
      onUpdate(set.id, { weight: parsed });
    }
  };

  const commitReps = () => {
    setIsRepsFocused(false);
    if (set.isCompleted) return;
    const parsed = parseNonNegativeInt(repsText);
    if (parsed !== set.reps) {
      onUpdate(set.id, { reps: parsed });
    }
  };

  const handlePressDone = () => {
    if (set.isCompleted) {
      onToggleDone(set.id);
      return;
    }

    const nextWeight = isWeightFocused
      ? parseNonNegativeFloat(weightText)
      : set.weight;
    const nextReps = isRepsFocused ? parseNonNegativeInt(repsText) : set.reps;

    if (nextWeight === null || nextReps === null || nextReps <= 0) {
      Alert.alert(
        "Enter weight & reps",
        "Please fill in both weight and reps before marking this set done.",
      );
      return;
    }

    setIsWeightFocused(false);
    setIsRepsFocused(false);
    onToggleDone(set.id, { weight: nextWeight, reps: nextReps });
  };

  return (
    <View
      className={`mb-2 flex-row items-center rounded-xl border px-2 py-2 ${
        set.isCompleted
          ? "border-lime/40 bg-lime/10"
          : "border-border bg-canvas"
      }`}
    >
      {/* Set Number */}
      <View className="w-10 items-center">
        <Text className="text-xs font-inter-bold text-primary-text">
          {set.setNumber}
        </Text>
      </View>

      {/* Weight Input (locked when completed) */}
      <View className="flex-1 pr-2">
        <TextInput
          value={displayWeight}
          onFocus={() => {
            setWeightText(set.weight !== null ? String(set.weight) : "");
            setIsWeightFocused(true);
          }}
          onChangeText={setWeightText}
          onEndEditing={commitWeight}
          editable={!set.isCompleted}
          keyboardType="decimal-pad"
          placeholder={isWeightFocused ? "" : weightUnit}
          placeholderTextColor={colors.mutedText}
          textAlign="center"
          style={{
            includeFontPadding: false,
            textAlign: "center",
            textAlignVertical: "center",
          }}
          className={`h-11 rounded-lg border px-2 py-0 text-sm font-inter-bold ${
            set.isCompleted
              ? "border-transparent bg-transparent text-primary-text"
              : "border-border bg-surface text-primary-text"
          }`}
        />
      </View>

      {/* Reps Input (locked when completed) */}
      <View className="flex-1 min-w-[64px] pr-2">
        <TextInput
          value={displayReps}
          onFocus={() => {
            setRepsText(set.reps !== null ? String(set.reps) : "");
            setIsRepsFocused(true);
          }}
          onChangeText={setRepsText}
          onEndEditing={commitReps}
          editable={!set.isCompleted}
          keyboardType="number-pad"
          placeholder={isRepsFocused ? "" : "reps"}
          placeholderTextColor={colors.mutedText}
          textAlign="center"
          style={{
            includeFontPadding: false,
            textAlign: "center",
            textAlignVertical: "center",
          }}
          className={`h-11 rounded-lg border px-2 py-0 text-sm font-inter-bold ${
            set.isCompleted
              ? "border-transparent bg-transparent text-primary-text"
              : "border-border bg-surface text-primary-text"
          }`}
        />
      </View>

      {/* Done Checkbox (locks/unlocks weight & reps) */}
      <Pressable
        onPress={handlePressDone}
        hitSlop={6}
        accessibilityLabel={`Mark set ${set.setNumber} ${set.isCompleted ? "incomplete" : "done"}`}
        className={`h-10 w-10 items-center justify-center rounded-lg border ${
          set.isCompleted
            ? "border-lime bg-lime"
            : "border-border bg-elevated"
        }`}
      >
        <Ionicons
          name={set.isCompleted ? "checkmark" : "lock-open-outline"}
          size={17}
          color={set.isCompleted ? colors.limeForeground : colors.mutedText}
        />
      </Pressable>
    </View>
  );
}
