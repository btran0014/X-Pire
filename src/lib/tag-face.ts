import { daysUntil, expiryStatus, type IsoDate } from './dates';

export type TagFace = {
  /** Big figure: days, weeks or months left (negative when expired). */
  figure: string;
  /** Unit or state word under the figure; carries the state without colour. */
  unit: string;
  tone: 'expired' | 'soon' | 'fresh' | 'none';
  /** Spoken version for screen readers. */
  spoken: string;
};

/** What the tag shows for an expiry date (pure; unit-tested). */
export function tagFace(expiresOn: IsoDate | null, today?: IsoDate): TagFace {
  if (!expiresOn)
    return { figure: '?', unit: 'Set date', tone: 'none', spoken: 'No expiry date set' };
  const days = daysUntil(expiresOn, today);
  const status = expiryStatus(expiresOn, today);
  if (status === 'expired') {
    return {
      // A true minus sign, not a hyphen.
      figure: `−${-days}`,
      unit: 'Expired',
      tone: 'expired',
      spoken: `Expired ${-days} day${days === -1 ? '' : 's'} ago`,
    };
  }
  if (days === 0) return { figure: '0', unit: 'Today', tone: 'soon', spoken: 'Use today' };
  const tone = status === 'expiringSoon' ? 'soon' : 'fresh';
  const prefix = tone === 'soon' ? 'Use soon' : 'Fresh';
  if (days >= 60) {
    const months = Math.round(days / 30);
    return {
      figure: String(months),
      unit: 'Mo',
      tone,
      spoken: `${prefix}, about ${months} months left`,
    };
  }
  if (days >= 14) {
    const weeks = Math.round(days / 7);
    return {
      figure: String(weeks),
      unit: 'Wks',
      tone,
      spoken: `${prefix}, about ${weeks} weeks left`,
    };
  }
  return {
    figure: String(days),
    unit: days === 1 ? 'Day' : 'Days',
    tone,
    spoken: `${prefix}, ${days} day${days === 1 ? '' : 's'} left`,
  };
}
