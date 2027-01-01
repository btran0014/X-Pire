import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { Platform } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { FieldRow, ValueButton } from './field';

export type TimeFieldProps = {
  label: string;
  hour: number;
  minute: number;
  onChange: (hour: number, minute: number) => void;
};

/** Time-of-day picker: native dialog on Android, compact picker on iOS. */
export function TimeField({ label, hour, minute, onChange }: TimeFieldProps) {
  const theme = useTheme();
  const value = new Date(2000, 0, 1, hour, minute);
  const onPicked = (_event: unknown, picked: Date) =>
    onChange(picked.getHours(), picked.getMinutes());

  return (
    <FieldRow label={label}>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={value}
          mode="time"
          display="compact"
          accentColor={theme.rimFresh}
          onValueChange={onPicked}
        />
      ) : (
        <ValueButton
          icon="clock-outline"
          text={format(value, 'p')}
          accessibilityLabel={`${label}: ${format(value, 'p')}. Change`}
          onPress={() =>
            DateTimePickerAndroid.open({ value, mode: 'time', onValueChange: onPicked })
          }
        />
      )}
    </FieldRow>
  );
}
