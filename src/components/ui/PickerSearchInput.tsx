import type { Ref } from "react";
import { Platform, TextInput, type TextInputProps } from "react-native";

import { useTheme } from "@/src/providers/ThemeProvider";

type PickerSearchInputProps = Pick<TextInputProps, "onChangeText" | "onSubmitEditing" | "returnKeyType" | "testID"> & {
  query: string;
  placeholder?: string;
  autoFocus?: boolean;
  ref?: Ref<TextInput>;
};

export function PickerSearchInput({
  query,
  placeholder = "Search…",
  autoFocus = Platform.OS === "web",
  ref,
  ...props
}: PickerSearchInputProps) {
  const { colors } = useTheme();
  const isWeb = Platform.OS === "web";

  // The overlay receives query updates through an effect. On web a controlled
  // value can restore the previous text before that effect updates the input,
  // interrupting typing, caret placement, and keyboard composition.
  return (
    <TextInput
      {...props}
      ref={ref}
      defaultValue={isWeb ? query : undefined}
      value={isWeb ? undefined : query}
      placeholder={placeholder}
      placeholderTextColor={colors.inkFaint}
      selectionColor={colors.primary}
      autoFocus={autoFocus}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="off"
      spellCheck={false}
      className="flex-1 p-0 font-sans text-body text-ink"
      style={isWeb ? ({ outlineStyle: "none" } as object) : undefined}
    />
  );
}
