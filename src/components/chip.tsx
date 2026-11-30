import { Pressable, StyleSheet } from 'react-native';

import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
  accessibilityLabel?: string;
};

/** A small rectangular label toggle (storage choice, include/skip, steppers). */
export function Chip({ label, selected, onPress, icon, accessibilityLabel }: ChipProps) {
  const theme = useTheme();
  const fg = selected ? theme.onTint : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? theme.tint : theme.backgroundElement,
          borderColor: selected ? theme.tint : theme.line,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      {label ? (
        <ThemedText type="smallBold" style={{ color: fg }}>
          {label}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    minWidth: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.tag,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    // Visual 40, touch 48: hitSlop above adds the rest.
    marginVertical: (TouchTarget - 40) / 2 - 4,
  },
});
