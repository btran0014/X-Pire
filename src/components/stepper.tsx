import { StyleSheet, View } from 'react-native';

import { Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { IconButton } from './icon-button';
import { AppText } from './text';

type StepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** What is being counted, for screen readers. */
  label?: string;
};

/** Minus, number, plus. */
export function Stepper({ value, onChange, min = 1, max = 999, label = 'Quantity' }: StepperProps) {
  const theme = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: theme.well }]}>
      <IconButton
        icon="minus"
        label="One fewer"
        onPress={() => onChange(Math.max(min, value - 1))}
      />
      <AppText
        variant="bodyStrong"
        center
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${label} ${value}`}
        style={styles.value}>
        {value}
      </AppText>
      <IconButton icon="plus" label="One more" onPress={() => onChange(Math.min(max, value + 1))} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.round,
  },
  value: {
    minWidth: Space.xxl,
    fontVariant: ['tabular-nums'],
  },
});
