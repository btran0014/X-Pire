import { AppText } from '@/components/text';
import type { ThemeColor } from '@/constants/theme';
import type { Tone } from '@/lib/freshness';

const COLORS: Record<Tone, ThemeColor> = {
  expired: 'wordExpired',
  soon: 'wordSoon',
  fresh: 'wordFresh',
  none: 'textSecondary',
};

/** The day word ("Today", "5 days") in its state colour, for use on the sheet. */
export function DayWord({ tone, children }: { tone: Tone; children: string }) {
  return (
    <AppText variant="bodyStrong" color={COLORS[tone]}>
      {children}
    </AppText>
  );
}
