import { daysUntil, expiryStatus, type IsoDate } from './dates';

/** Which rim a dish gets. The words always say the same thing. */
export type Tone = 'expired' | 'soon' | 'fresh' | 'none';

export type Freshness = {
  tone: Tone;
  /** Short words for the screen: "Today", "Tomorrow", "5 days", "3 weeks". */
  word: string;
  /** Full sentence for screen readers. */
  spoken: string;
};

/** How an item is doing, in a colour name and in words (pure; unit-tested). */
export function freshness(expiresOn: IsoDate | null, today?: IsoDate): Freshness {
  if (!expiresOn) return { tone: 'none', word: 'No date', spoken: 'No expiry date set' };
  const days = daysUntil(expiresOn, today);
  const status = expiryStatus(expiresOn, today);
  if (status === 'expired') {
    return { tone: 'expired', word: 'Expired', spoken: `Expired ${plural(-days, 'day')} ago` };
  }
  // The last day is as urgent as expired: same rim, its own word.
  if (days === 0) return { tone: 'expired', word: 'Today', spoken: 'Use today' };

  const tone = status === 'expiringSoon' ? 'soon' : 'fresh';
  const prefix = tone === 'soon' ? 'Use soon' : 'Fresh';
  if (days >= 60) {
    const months = plural(Math.round(days / 30), 'month');
    return { tone, word: months, spoken: `${prefix}, about ${months} left` };
  }
  if (days >= 14) {
    const weeks = plural(Math.round(days / 7), 'week');
    return { tone, word: weeks, spoken: `${prefix}, about ${weeks} left` };
  }
  return {
    tone,
    word: days === 1 ? 'Tomorrow' : plural(days, 'day'),
    spoken: `${prefix}, ${plural(days, 'day')} left`,
  };
}

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}
