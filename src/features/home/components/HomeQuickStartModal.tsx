// src/features/home/components/HomeQuickStartModal.tsx

import { useState } from "react";
import {
  ActivityIndicator,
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

interface HomeQuickStartModalProps {
  visible: boolean;
  isStarting: boolean;
  onStart: (workoutName: string) => Promise<boolean>;
  onClose: () => void;
}

export function HomeQuickStartModal({
  visible,
  isStarting,
  onStart,
  onClose,
}: HomeQuickStartModalProps) {
  const { colors } = useAppTheme();
  const [name, setName] = useState("");

  const handleClose = () => {
    if (isStarting) return;
    setName("");
    onClose();
  };

  const handleSubmit = async () => {
    if (isStarting) return;
    const trimmed = name.trim() || "Quick Workout";
    const didStart = await onStart(trimmed);
    if (didStart) {
      setName("");
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <Pressable
          onPress={handleClose}
          className="flex-1 justify-center bg-black/65 px-5"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="rounded-3xl border border-border bg-surface p-5"
          >
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-inter-bold text-primary-text">
                Name Your Workout
              </Text>
              <Pressable
                onPress={handleClose}
                hitSlop={10}
                accessibilityLabel="Close quick start modal"
                className="h-8 w-8 items-center justify-center rounded-full bg-canvas"
              >
                <Ionicons name="close" size={18} color={colors.mutedText} />
              </Pressable>
            </View>

            <Text className="mt-1 text-xs font-inter text-muted-text">
              Give this session a name or leave blank for Quick Workout.
            </Text>

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Arm Day, Conditioning..."
              placeholderTextColor={colors.mutedText}
              autoFocus
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={() => void handleSubmit()}
              className="mt-4 rounded-2xl border border-border bg-canvas px-4 py-3.5 text-sm font-inter-semibold text-primary-text"
            />

            <View className="mt-4 flex-row gap-2.5">
              <Pressable
                disabled={isStarting}
                onPress={handleClose}
                className="flex-1 items-center justify-center rounded-full border border-border bg-canvas py-3.5 active:opacity-80"
              >
                <Text className="text-sm font-inter-bold text-primary-text">
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                disabled={isStarting}
                onPress={() => void handleSubmit()}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-lime py-3.5 active:opacity-85"
              >
                {isStarting ? (
                  <ActivityIndicator
                    size="small"
                    color={colors.limeForeground}
                  />
                ) : (
                  <>
                    <Ionicons
                      name="play"
                      size={14}
                      color={colors.limeForeground}
                    />
                    <Text className="text-sm font-inter-bold text-lime-foreground">
                      Start
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
