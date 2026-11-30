import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { DateFieldProps } from './date-field';
import { ThemedText } from './themed-text';

/** Web version: the browser's own date input. */
export function DateField({ label, value, onChange, minimumDate }: DateFieldProps) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {createElement('input', {
        type: 'date',
        value: value ?? '',
        min: minimumDate,
        'aria-label': label,
        onChange: (e: { target: { value: string } }) => {
          if (e.target.value) onChange(e.target.value);
        },
        style: {
          font: 'inherit',
          fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          fontWeight: 600,
          padding: `${Spacing.two}px ${Spacing.three}px`,
          minHeight: 44,
          borderRadius: Radius.tag,
          border: `1.5px solid ${theme.line}`,
          background: theme.backgroundElement,
          color: theme.text,
          colorScheme: 'light dark',
        },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: 48,
  },
});
