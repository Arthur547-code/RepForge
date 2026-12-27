// src/features/profile/components/ProfilePreferenceModal.tsx

import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

export interface PreferenceOption<T extends string> {
  value: T;
  label: string;
  subtitle?: string;
}

interface ProfilePreferenceModalProps<T extends string> {
  visible: boolean;
  title: string;
  options: PreferenceOption<T>[];
  selectedValue: T | undefined;
  isSaving?: boolean;
  onSelect: (value: T) => void;
  onClose: () => void;
}

export function ProfilePreferenceModal<T extends string>({
  visible,
  title,
  options,
  selectedValue,
  isSaving = false,
  onSelect,
  onClose,
}: ProfilePreferenceModalProps<T>) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        className="flex-1 justify-end bg-black/60"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{ paddingBottom: Math.max(insets.bottom, 20) }}
          className="rounded-t-3xl border-t border-border bg-surface px-5 pt-5"
        >
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-lg font-inter-bold text-primary-text">
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close preference picker"
              className="h-8 w-8 items-center justify-center rounded-full bg-canvas"
            >
              <Ionicons name="close" size={18} color={colors.mutedText} />
            </Pressable>
          </View>

          <View className="gap-2.5">
            {options.map((option) => {
              const isSelected = option.value === selectedValue;
              return (
                <Pressable
                  key={option.value}
                  disabled={isSaving}
                  onPress={() => onSelect(option.value)}
                  className={`flex-row items-center justify-between rounded-2xl border px-4 py-3.5 active:opacity-85 ${
                    isSelected
                      ? "border-lime bg-lime/10"
                      : "border-border bg-canvas"
                  }`}
                >
                  <View className="flex-1 pr-3">
                    <Text
                      className={`text-sm font-inter-semibold ${
                        isSelected ? "text-lime" : "text-primary-text"
                      }`}
                    >
                      {option.label}
                    </Text>
                    {option.subtitle ? (
                      <Text className="mt-0.5 text-xs font-inter text-muted-text">
                        {option.subtitle}
                      </Text>
                    ) : null}
                  </View>

                  {isSelected ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={colors.lime}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
