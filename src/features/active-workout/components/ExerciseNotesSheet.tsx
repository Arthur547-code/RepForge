// src/features/active-workout/components/ExerciseNotesSheet.tsx

import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import type { WorkoutSessionExerciseInput } from "../schema/active-workout.schema";

interface ExerciseNotesSheetProps {
  exercise: WorkoutSessionExerciseInput | null;
  onClose: () => void;
  onSave: (sessionExerciseId: string, notes: string | null) => void;
}

export function ExerciseNotesSheet({
  exercise,
  onClose,
  onSave,
}: ExerciseNotesSheetProps) {
  if (!exercise) return null;

  return (
    <ExerciseNotesModalContent
      key={exercise.id}
      exercise={exercise}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function ExerciseNotesModalContent({
  exercise,
  onClose,
  onSave,
}: {
  exercise: WorkoutSessionExerciseInput;
  onClose: () => void;
  onSave: (sessionExerciseId: string, notes: string | null) => void;
}) {
  const { colors } = useAppTheme();
  const [notes, setNotes] = useState(exercise.notes ?? "");

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 justify-end bg-black/60"
      >
        <View className="rounded-t-3xl border-t border-border bg-surface px-5 pb-8 pt-5">
          <View className="mb-4 flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-[10px] font-inter-bold uppercase tracking-wider text-lime">
                Exercise Notes
              </Text>
              <Text
                className="mt-0.5 text-lg font-inter-bold text-primary-text"
                numberOfLines={1}
              >
                {exercise.exerciseNameSnapshot}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.mutedText} />
            </Pressable>
          </View>

          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={4}
            placeholder="Add grip cues, bench height, or form reminders..."
            placeholderTextColor={colors.mutedText}
            textAlignVertical="top"
            className="min-h-[110px] rounded-2xl border border-border bg-canvas p-3.5 text-sm font-inter text-primary-text"
          />

          <View className="mt-4 flex-row gap-3">
            <Pressable
              onPress={() => {
                const hasExistingNotes =
                  notes.trim().length > 0 || Boolean(exercise.notes?.trim());
                if (!hasExistingNotes) {
                  onSave(exercise.id, null);
                  onClose();
                  return;
                }

                Alert.alert(
                  "Clear Notes?",
                  "Are you sure you want to remove the notes for this exercise?",
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Clear",
                      style: "destructive",
                      onPress: () => {
                        onSave(exercise.id, null);
                        onClose();
                      },
                    },
                  ],
                );
              }}
              className="h-12 flex-1 items-center justify-center rounded-xl border border-border bg-elevated active:opacity-80"
            >
              <Text className="text-xs font-inter-bold text-muted-text">
                Clear
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const trimmed = notes.trim();
                onSave(exercise.id, trimmed.length > 0 ? trimmed : null);
                onClose();
              }}
              className="h-12 flex-[2] items-center justify-center rounded-xl bg-lime active:opacity-85"
            >
              <Text className="text-xs font-inter-bold text-lime-foreground">
                Save Notes
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
