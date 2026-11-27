// src\features\workout\components\WorkoutCoverPicker.tsx
import { Alert, Image, Pressable, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";

interface WorkoutCoverPickerProps {
  value?: string | null;
  onChange: (value: string | null) => void;
}

export function WorkoutCoverPicker({ value, onChange }: WorkoutCoverPickerProps) {
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (result.canceled) return;

    // Keep the picker result local. Cloudinary upload happens after Save.
    onChange(result.assets[0].uri);
  };

  const removeImage = () => {
    Alert.alert("Remove workout image?", "This removes the image from this workout.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => onChange(null) },
    ]);
  };

  if (value) {
    return (
      <View className="mb-3 h-40 overflow-hidden rounded-2xl border border-border bg-elevated">
        <Image source={{ uri: value }} className="h-full w-full" resizeMode="cover" />
        <View className="absolute inset-x-0 bottom-0 flex-row justify-end gap-2 bg-black/55 p-3">
          <Pressable accessibilityLabel="Change workout cover image" onPress={pickImage} className="rounded-lg bg-surface px-3 py-2 active:opacity-80">
            <Text className="text-primary-text text-[10px] font-inter-bold">CHANGE</Text>
          </Pressable>
          <Pressable accessibilityLabel="Remove workout cover image" onPress={removeImage} className="rounded-lg bg-surface px-3 py-2 active:opacity-80">
            <Text className="text-danger text-[10px] font-inter-bold">REMOVE</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityLabel="Add workout cover image"
      onPress={pickImage}
      className="h-32 mb-3 overflow-hidden rounded-2xl border border-border bg-elevated active:opacity-85"
    >
      <View className="absolute -right-5 -top-10 h-36 w-36 rounded-full bg-lime opacity-10" />
      <View className="absolute -bottom-16 -left-8 h-32 w-32 rounded-full bg-success opacity-10" />
      <View className="flex-1 items-center justify-center">
        <View className="mb-1 h-9 w-9 items-center justify-center rounded-full border border-lime/50 bg-canvas">
          <Text className="text-lime text-base">+</Text>
        </View>
        <Text className="text-primary-text text-[11px] font-inter-bold">
          Add workout image
        </Text>
        <Text className="mt-0.5 text-muted-text text-[9px] font-inter">
          Optional cover image
        </Text>
      </View>
    </Pressable>
  );
}
