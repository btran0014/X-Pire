import { useTheme } from '@/hooks/use-theme';

import type { DateFieldProps } from './date-field';
import { FieldRow } from './field';
import { webValueInput } from './web-value-input';

/** Web version: the browser's own date input. */
export function DateField({ label, value, onChange, minimumDate }: DateFieldProps) {
  const theme = useTheme();
  return (
    <FieldRow label={label}>
      {webValueInput(theme, {
        type: 'date',
        value: value ?? '',
        min: minimumDate,
        'aria-label': label,
        onChange: (e) => {
          if (e.target.value) onChange(e.target.value);
        },
      })}
    </FieldRow>
  );
}
