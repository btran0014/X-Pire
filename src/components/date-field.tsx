import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { todayIso, toIsoDate, type IsoDate } from '@/lib/dates';

import { Button } from './button';
import { FieldRow, ValueButton } from './field';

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

  if (Platform.OS === 'ios') {
    if (value) {
      return (
        <FieldRow label={label}>
          <DateTimePicker
            value={parseISO(value)}
            mode="date"
            display="compact"
            minimumDate={min}
            accentColor={theme.rimFresh}
            onValueChange={(_event, picked) => onChange(toIsoDate(picked))}
          />
        </FieldRow>
      );
    }
    // No date yet: show a calendar the user confirms, so nothing is saved until they choose.
    return (
      <View style={styles.stack}>
        <FieldRow label={label}>
          {picking ? null : (
            <ValueButton
              icon="calendar-month-outline"
              text="Set date"
              accessibilityLabel={`${label}: not set. Set date`}
              onPress={() => setPicking(start)}
            />
          )}
        </FieldRow>
        {picking ? (
          <>
            <DateTimePicker
              value={picking}
              mode="date"
              display="inline"
              minimumDate={min}
              accentColor={theme.rimFresh}
              onValueChange={(_event, picked) => setPicking(picked)}
            />
            <View style={styles.actions}>
              <Button label="Cancel" variant="secondary" grow onPress={() => setPicking(null)} />
              <Button
                label="Use this date"
                icon="check"
                grow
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
    <FieldRow label={label}>
      <ValueButton
        icon="calendar-month-outline"
        text={value ? format(parseISO(value), 'EEE, MMM d, yyyy') : 'Set date'}
        accessibilityLabel={
          value
            ? `${label}: ${format(parseISO(value), 'PPP')}. Change`
            : `${label}: not set. Set date`
        }
        onPress={() =>
          DateTimePickerAndroid.open({
            value: start,
            mode: 'date',
            minimumDate: min,
            onValueChange: (_event, picked) => onChange(toIsoDate(picked)),
          })
        }
      />
    </FieldRow>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: Space.s,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
});
