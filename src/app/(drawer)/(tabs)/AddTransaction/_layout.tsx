import { Stack, useIsFocused } from "expo-router";

export default function AddTransactionLayout() {
  const isFocused = useIsFocused();

  if (!isFocused) return null;

  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
