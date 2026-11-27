// src\features\workout\components\WorkoutTextField.tsx
import { Text, TextInput } from "react-native";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

interface WorkoutTextFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  className?: string;
}

export function WorkoutTextField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  className = "",
}: WorkoutTextFieldProps) {
  const { getRawColor } = useAppTheme();
  const placeholderColor = getRawColor("mutedText");
  const selectionColor = getRawColor("lime");

  return (
    <>
      <Text className="text-muted-text text-[9px] font-inter">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={placeholderColor}
        selectionColor={selectionColor}
        multiline={multiline}
        className={`rounded-xl border border-input-border bg-input px-3 text-primary-text text-[13px] font-inter ${multiline ? "h-14 py-3" : "h-12"} ${className}`}
      />
    </>
  );
}
