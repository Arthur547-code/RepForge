// src/features/active-workout/components/SessionExerciseCard.tsx

import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";
import type { PreviousSetPerformance } from "../repositories/workout-session.repository";
import type {
  UpdateSetInput,
  WeightUnit,
  WorkoutSessionExerciseInput,
} from "../schema/active-workout.schema";
import { WorkoutSetRow } from "./WorkoutSetRow";

interface SessionExerciseCardProps {
  exercise: WorkoutSessionExerciseInput;
  weightUnit: WeightUnit;
  previousSets?: PreviousSetPerformance[];
  defaultExpanded?: boolean;
  onUpdateSet: (setId: string, input: UpdateSetInput) => void;
  onToggleSetDone: (setId: string, input?: UpdateSetInput) => void;
  onAddSet: (sessionExerciseId: string) => void;
  onRemoveSet: (setId: string) => void;
  onRemoveExercise: (sessionExerciseId: string) => void;
  onOpenNotes: (exercise: WorkoutSessionExerciseInput) => void;
}

export function SessionExerciseCard({
  exercise,
  weightUnit,
  previousSets = [],
  defaultExpanded = false,
  onUpdateSet,
  onToggleSetDone,
  onAddSet,
  onRemoveSet,
  onRemoveExercise,
  onOpenNotes,
}: SessionExerciseCardProps) {
  const { colors } = useAppTheme();
  const [expanded, setExpanded] = useState(defaultExpanded);

  const completedCount = exercise.sets.filter((set) => set.isCompleted).length;
  const totalCount = exercise.sets.length;
  const hasNotes = Boolean(exercise.notes?.trim());
  const lastSet = exercise.sets[exercise.sets.length - 1];

  const handleConfirmRemoveExercise = () => {
    Alert.alert(
      "Remove exercise?",
      `Remove ${exercise.exerciseNameSnapshot} from this session?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => onRemoveExercise(exercise.id),
        },
      ],
    );
  };

  return (
    <View className="mb-3 overflow-hidden rounded-2xl border border-border bg-surface">
      {/* Accordion Header */}
      <Pressable
        onPress={() => setExpanded((current) => !current)}
        className="flex-row items-center justify-between px-4 py-3.5 active:bg-elevated"
      >
        <View className="flex-1 pr-3">
          <Text
            className="text-base font-inter-bold text-primary-text"
            numberOfLines={1}
          >
            {exercise.exerciseNameSnapshot}
          </Text>
          <Text className="mt-0.5 text-xs font-inter-medium text-muted-text">
            Target: {exercise.targetSets} × {exercise.targetRepsMin}
            {exercise.targetRepsMax !== exercise.targetRepsMin
              ? `-${exercise.targetRepsMax}`
              : ""}{" "}
            reps · {exercise.restSeconds}s rest
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          {/* Tap or hold Notes button */}
          <Pressable
            onPress={(event) => {
              event.stopPropagation();
              onOpenNotes(exercise);
            }}
            onLongPress={(event) => {
              event.stopPropagation();
              onOpenNotes(exercise);
            }}
            hitSlop={8}
            accessibilityLabel="Exercise notes"
            className={`h-8 w-8 items-center justify-center rounded-lg border ${
              hasNotes
                ? "border-lime/50 bg-lime/15"
                : "border-border bg-elevated"
            }`}
          >
            <Ionicons
              name="document-text-outline"
              size={15}
              color={hasNotes ? colors.lime : colors.mutedText}
            />
          </Pressable>

          <View className="rounded-full border border-border bg-elevated px-2.5 py-1">
            <Text className="text-[11px] font-inter-bold text-lime">
              {completedCount}/{totalCount}
            </Text>
          </View>

          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.mutedText}
          />
        </View>
      </Pressable>

      {/* Accordion Body (Previous Performance + Set Table) */}
      {expanded ? (
        <View className="border-t border-border px-3 pb-3 pt-3">
          {/* Separate Previous Performance Section */}
          {previousSets.length > 0 ? (
            <View className="mb-3 rounded-xl border border-border bg-canvas px-3 py-2.5">
              <Text className="mb-1.5 text-[10px] font-inter-bold uppercase tracking-wider text-muted-text">
                Previous Workout
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {previousSets.map((prev) => (
                  <View
                    key={prev.setNumber}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1"
                  >
                    <Text className="text-[11px] font-inter-semibold text-primary-text">
                      S{prev.setNumber}:{" "}
                      <Text className="text-lime">
                        {prev.weight ?? 0}
                        {prev.weightUnit} × {prev.reps ?? 0}
                      </Text>
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View className="mb-2 flex-row items-center px-2">
            <Text className="w-10 text-center text-[10px] font-inter-bold uppercase tracking-wider text-muted-text">
              Set
            </Text>
            <Text className="flex-1 pr-2 text-center text-[10px] font-inter-bold uppercase tracking-wider text-muted-text">
              {weightUnit}
            </Text>
            <Text className="flex-1 pr-2 text-center text-[10px] font-inter-bold uppercase tracking-wider text-muted-text">
              Reps
            </Text>
            <Text className="w-10 text-center text-[10px] font-inter-bold uppercase tracking-wider text-muted-text">
              Done
            </Text>
          </View>

          {exercise.sets.map((set) => (
            <WorkoutSetRow
              key={set.id}
              set={set}
              weightUnit={weightUnit}
              onUpdate={onUpdateSet}
              onToggleDone={onToggleSetDone}
            />
          ))}

          {/* Set & Exercise Actions */}
          <View className="mt-2 flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={() => onAddSet(exercise.id)}
                className="flex-row items-center gap-1 rounded-xl border border-border bg-elevated px-3 py-2 active:opacity-80"
              >
                <Ionicons name="add" size={15} color={colors.lime} />
                <Text className="text-xs font-inter-semibold text-primary-text">
                  Add Set
                </Text>
              </Pressable>

              {exercise.sets.length > 1 && lastSet && !lastSet.isCompleted ? (
                <Pressable
                  onPress={() => onRemoveSet(lastSet.id)}
                  className="flex-row items-center gap-1 rounded-xl border border-border bg-elevated px-3 py-2 active:opacity-80"
                >
                  <Ionicons name="remove" size={15} color={colors.mutedText} />
                  <Text className="text-xs font-inter-semibold text-muted-text">
                    Remove Set
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <Pressable
              onPress={handleConfirmRemoveExercise}
              hitSlop={8}
              className="rounded-xl px-2.5 py-2 active:opacity-75"
            >
              <Text className="text-xs font-inter-semibold text-destructive">
                Remove
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}
