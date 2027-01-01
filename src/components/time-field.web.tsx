import { useTheme } from '@/hooks/use-theme';

import { FieldRow } from './field';
import type { TimeFieldProps } from './time-field';
import { webValueInput } from './web-value-input';

const pad = (n: number) => String(n).padStart(2, '0');

/** Web version: the browser's own time input. */
export function TimeField({ label, hour, minute, onChange }: TimeFieldProps) {
  const theme = useTheme();
  return (
    <FieldRow label={label}>
      {webValueInput(theme, {
        type: 'time',
        value: `${pad(hour)}:${pad(minute)}`,
        'aria-label': label,
        onChange: (e) => {
          const [h, m] = e.target.value.split(':').map(Number);
          if (Number.isFinite(h) && Number.isFinite(m)) onChange(h!, m!);
        },
      })}
    </FieldRow>
  );
}
