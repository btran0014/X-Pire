import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { todayIso, toIsoDate, type IsoDate } from '@/lib/dates';

import { Chip } from './chip';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

export type DateFieldProps = {
  label: string;
  /** null: no date yet. The field asks for one instead of inventing it. */
  value: IsoDate | null;
  onChange: (value: IsoDate) => void;
  minimumDate?: IsoDate;
};

/** Calendar-date picker: native dialog on Android, compact inline picker on iOS. */
export function DateField({ label, value, onChange, minimumDate }: DateFieldProps) {
  const theme = useTheme();
  const [picking, setPicking] = useState<Date | null>(null);
  const min = minimumDate ? parseISO(minimumDate) : undefined;
  const start = parseISO(
    value ?? (minimumDate && minimumDate > todayIso() ? minimumDate : todayIso()),
  );

  const fieldButton = (text: string, onPress: () => void, accessibilityLabel: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.line,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <Icon name="calendar-month-outline" size={18} color={value ? theme.text : theme.tint} />
      <ThemedText type="smallBold" themeColor={value ? 'text' : 'tint'}>
        {text}
      </ThemedText>
    </Pressable>
  );

  if (Platform.OS === 'ios') {
    if (value) {
      return (
        <View style={styles.row}>
          <ThemedText type="smallBold">{label}</ThemedText>
          <DateTimePicker
            value={parseISO(value)}
            mode="date"
            display="compact"
            minimumDate={min}
            accentColor={theme.tint}
            onValueChange={(_event, picked) => onChange(toIsoDate(picked))}
          />
        </View>
      );
    }
    // No date yet: show a calendar the user confirms, so nothing is saved until they choose.
    return (
      <View style={styles.stack}>
        <View style={styles.row}>
          <ThemedText type="smallBold">{label}</ThemedText>
          {picking
            ? null
            : fieldButton('Set date', () => setPicking(start), `${label}: not set. Set date`)}
        </View>
        {picking ? (
          <>
            <DateTimePicker
              value={picking}
              mode="date"
              display="inline"
              minimumDate={min}
              accentColor={theme.tint}
              onValueChange={(_event, picked) => setPicking(picked)}
            />
            <View style={styles.actions}>
              <Chip label="Cancel" selected={false} onPress={() => setPicking(null)} />
              <Chip
                label="Use this date"
                icon="check"
                selected
                onPress={() => {
                  onChange(toIsoDate(picking));
                  setPicking(null);
                }}
              />
            </View>
          </>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {fieldButton(
        value ? format(parseISO(value), 'EEE, MMM d, yyyy') : 'Set date',
        () =>
          DateTimePickerAndroid.open({
            value: start,
            mode: 'date',
            minimumDate: min,
            onValueChange: (_event, picked) => onChange(toIsoDate(picked)),
          }),
        value
          ? `${label}: ${format(parseISO(value), 'PPP')}. Change`
          : `${label}: not set. Set date`,
      )}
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
  stack: {
    gap: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.two,
  },
  button: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.tag,
    borderWidth: 1.5,
  },
});
