// src\features\workout\components\screen\WorkoutBuilderScreen.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/lib/auth/auth-client";
import { profileService } from "@/features/profile/services/profile.service";
import { workoutService } from "@/features/workout/services/workout.service";
import { workoutImageService } from "@/features/workout/services/workout-image.service";
import type { WorkoutWithExercises } from "@/features/workout/repositories/workout.repository";
import { useWorkout } from "@/features/workout/hooks/useWorkouts";
import { workoutSchema } from "@/features/workout/schema/workout.schema";
import { WorkoutBuilderHeader } from "../WorkoutBuilderHeader";
import { WorkoutCoverPicker } from "../WorkoutCoverPicker";
import { WorkoutExerciseCard } from "../WorkoutExerciseCard";
import { WorkoutExercisePicker } from "../WorkoutExercisePicker";
import { WorkoutTextField } from "../WorkoutTextField";
import type { WorkoutBuilderScreenProps } from "@/features/workout/types/workout-builder.types";
import { useWorkoutExercises } from "../../hooks/useWorkoutExercises";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

export function WorkoutBuilderScreen({ mode, workoutId }: WorkoutBuilderScreenProps) {
  const { colors } = useAppTheme();
  const isEditing = mode === "edit";
  const { data: existingWorkout, isLoading } = useWorkout(
    isEditing ? workoutId : undefined,
  );

  if (isEditing && isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator color={colors.lime} />
      </View>
    );
  }

  return (
    <WorkoutBuilderForm
      key={existingWorkout?.id ?? "create"}
      mode={mode}
      workoutId={workoutId}
      initialWorkout={existingWorkout ?? null}
    />
  );
}

interface WorkoutBuilderFormProps extends WorkoutBuilderScreenProps {
  initialWorkout: WorkoutWithExercises | null;
}

function WorkoutBuilderForm({
  mode,
  workoutId,
  initialWorkout,
}: WorkoutBuilderFormProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const queryClient = useQueryClient();
  const { data: authSession } = authClient.useSession();
  const isEditing = mode === "edit";
  const [name, setName] = useState(initialWorkout?.name ?? "");
  const [description, setDescription] = useState(
    initialWorkout?.description ?? "",
  );
  const [image, setImage] = useState<string | null>(
    initialWorkout?.image ?? null,
  );
  const {
    exercises,
    addExercises,
    updateExercise,
    removeExercise,
    moveExercise,
    hasExercises,
  } = useWorkoutExercises(
    initialWorkout?.items.map((item) => ({
      id: item.exerciseId,
      name: item.exerciseName,
      image: item.exerciseImage,
      sets: item.targetSets,
      repsMin: item.targetRepsMin,
      repsMax: item.targetRepsMax,
      rest: item.restSeconds,
    })) ?? [],
  );
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saveLockRef = useRef(false);

  useEffect(() => {
    if (
      !isEditing ||
      !initialWorkout ||
      initialWorkout.image ||
      !initialWorkout.imageLocalUri
    ) {
      return;
    }

    let isMounted = true;
    workoutImageService
      .getAvailableLocalUri(initialWorkout.imageLocalUri)
      .then((availableLocalImage) => {
        if (!isMounted || !availableLocalImage) return;
        setImage(availableLocalImage);
      });

    return () => {
      isMounted = false;
    };
  }, [initialWorkout, isEditing]);

  const canSave = useMemo(
    () => name.trim().length > 0 && hasExercises,
    [hasExercises, name],
  );

  const handleSave = async () => {
    if (!canSave || isSaving || saveLockRef.current) return;

    const validation = workoutSchema.safeParse({
      id: isEditing ? workoutId : undefined,
      name,
      description,
      image,
      exercises: exercises.map((exercise, position) => ({
        exerciseId: exercise.id,
        position,
        targetSets: exercise.sets,
        targetRepsMin: exercise.repsMin,
        targetRepsMax: exercise.repsMax,
        restSeconds: exercise.rest,
      })),
    });

    if (!validation.success) {
      Alert.alert(
        "Check workout details",
        validation.error.issues[0]?.message ?? "Please review the form.",
      );
      return;
    }

    saveLockRef.current = true;
    setIsSaving(true);

    try {
      const userId =
        authSession?.user?.id ??
        (await authClient.getSession()).data?.user?.id ??
        (await profileService.getStoredUserId());
      if (!userId) {
        Alert.alert("Sign in required", "Please sign in before saving a workout.");
        return;
      }

      await workoutService.saveWorkout({
        id: isEditing ? workoutId : undefined,
        userId,
        name,
        description,
        imageUri: image,
        exercises,
      });

      // difference between invalidate and revalidate: invalidate removes the cached data, while revalidate fetches the latest data.
      // So we are invalidating the cache for the user's workouts so that the next time they are fetched, they will be re-fetched from the server.
      await queryClient.invalidateQueries({ queryKey: ["workouts", userId] });
      if (isEditing && workoutId) {
        await queryClient.invalidateQueries({ queryKey: ["workout", workoutId] });
      }

      Alert.alert(
        isEditing ? "Workout updated" : "Workout saved",
        image
          ? "The cover is saved locally and will upload when connectivity is available."
          : "The workout is saved locally and queued for sync.",
        [{ text: "Done", onPress: () => router.back() }],
      );
    } catch (error) {
      Alert.alert(
        "Unable to save workout",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      saveLockRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: Math.max(insets.bottom, 24) + 12,
        }}
      >
        <WorkoutBuilderHeader
          title={isEditing ? "Edit workout" : "Create workout"}
          badgeText={isEditing ? "EDIT" : "DRAFT"}
          onBack={() => router.back()}
        />

        <WorkoutCoverPicker value={image} onChange={setImage} />

        <WorkoutTextField
          label="Workout name"
          value={name}
          onChangeText={setName}
          placeholder="Give your workout a name"
          className="mt-3 mb-3"
        />
        <WorkoutTextField
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="What is this workout for?"
          multiline
          className="mt-3"
        />

        <View className="mt-5 flex-row items-center justify-between">
          <Text className="text-primary-text text-[13px] font-inter-bold">Exercises</Text>
          <Text className="text-[10px] font-inter-medium text-muted-text">Use arrows to reorder</Text>
        </View>

        <View className="mt-2 gap-2.5">
          {exercises.map((exercise, index) => (
            <WorkoutExerciseCard
              key={exercise.id}
              exercise={exercise}
              index={index}
              onChange={updateExercise}
              onRemove={() => removeExercise(exercise.id)}
              canMoveUp={index > 0}
              canMoveDown={index < exercises.length - 1}
              onMoveUp={() => moveExercise(exercise.id, -1)}
              onMoveDown={() => moveExercise(exercise.id, 1)}
            />
          ))}
        </View>

        <Pressable
          onPress={() => setIsPickerVisible(true)}
          className="mt-3 h-11 flex-row items-center justify-between rounded-xl border border-border bg-surface px-4 active:opacity-80"
        >
          <View className="flex-row items-center gap-3">
            <Text className="text-lime text-lg font-inter">+</Text>
            <Text className="text-primary-text text-[11px] font-inter-medium">Add exercise</Text>
          </View>
          <Text className="text-muted-text text-xl">›</Text>
        </Pressable>

        <Pressable
          disabled={!canSave || isSaving}
          onPress={handleSave}
          className={`mt-6 h-14 flex-row items-center justify-center rounded-xl bg-lime ${!canSave || isSaving ? "opacity-40" : "active:opacity-85"}`}
        >
          {isSaving && <ActivityIndicator size="small" color={colors.limeForeground} className="mr-2" />}
          <Text className="text-[12px] font-inter-bold text-lime-foreground">
            {isSaving ? (isEditing ? "Updating workout..." : "Saving workout...") : isEditing ? "Update workout" : "Save workout"}
          </Text>
        </Pressable>
      </ScrollView>

      <WorkoutExercisePicker
        key={isPickerVisible ? "picker-open" : "picker-closed"}
        visible={isPickerVisible}
        selectedIds={exercises.map((exercise) => exercise.id)}
        onClose={() => setIsPickerVisible(false)}
        onDone={(selectedExercises) => {
          addExercises(selectedExercises);
          setIsPickerVisible(false);
        }}
      />
    </View>
  );
}
