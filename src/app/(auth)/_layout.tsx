// src/app/(auth)/_layout.tsx

import { Stack } from "expo-router";
import { useAppTheme } from "@/theme/hooks/useAppTheme";

const AuthLayout = () => {
  const { colors } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "fade",
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="sign-in" />
    </Stack>
  );
};

export default AuthLayout;
