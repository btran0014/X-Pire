import { Pressable, StyleSheet } from 'react-native';

import { Size, Space, type ThemeColor } from '@/constants/theme';

import { AppText } from './text';

type TextButtonProps = { label: string; onPress: () => void; color?: ThemeColor };

/** A plain word button for headers and small choices ("Cancel", "Select all"). */
export function TextButton({ label, onPress, color = 'text' }: TextButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, { opacity: pressed ? 0.55 : 1 }]}>
      <AppText variant="bodyStrong" color={color} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: Size.touch,
    minWidth: Size.touch,
    justifyContent: 'center',
    paddingHorizontal: Space.s,
  },
  label: {
    textDecorationLine: 'underline',
  },
});
