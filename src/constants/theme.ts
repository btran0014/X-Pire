import '@/global.css';

import { Platform } from 'react-native';

/**
 * Shelf Tag: white shelf-label stock on a pale cool ground, ink-black type, brand green for
 * actions and selection, and three tag fills that carry expiry state (always with a word too).
 */
export const Colors = {
  light: {
    /** Page ground behind labels. */
    background: '#EFF2F2',
    /** Label stock: rows, panels, bars. */
    backgroundElement: '#FFFFFF',
    /** Photo tiles, pressed states, inputs. */
    backgroundSelected: '#F4F5F2',
    text: '#111412',
    textSecondary: '#555C58',
    line: '#E1E4DF',
    tint: '#1E7A49',
    onTint: '#FFFFFF',
    tintSoft: '#E4F1E8',
    danger: '#C42B2B',
    /** Expiry state: text colours (on label stock). */
    expired: '#B8241F',
    expiringSoon: '#7A5600',
    fresh: '#17603A',
    /** Expiry state: tag fills and their ink. */
    tagExpired: '#D62F2F',
    onTagExpired: '#FFFFFF',
    tagSoon: '#FFD23F',
    onTagSoon: '#111412',
    tagFresh: '#E4F1E8',
    onTagFresh: '#17603A',
  },
  dark: {
    background: '#0E1110',
    backgroundElement: '#191D1B',
    backgroundSelected: '#232825',
    text: '#EDEFEB',
    textSecondary: '#A2AAA5',
    line: '#2B312E',
    tint: '#43B472',
    onTint: '#07140C',
    tintSoft: '#16301F',
    danger: '#F0675C',
    expired: '#FF7A6E',
    expiringSoon: '#F2C230',
    fresh: '#7FD3A0',
    tagExpired: '#D9372F',
    onTagExpired: '#FFFFFF',
    tagSoon: '#F2C230',
    onTagSoon: '#111412',
    tagFresh: '#1B3826',
    onTagFresh: '#8FDDAD',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Barlow Condensed (OFL) carries the shelf-label voice: titles and tag numerals. */
export const DisplayFonts = {
  semibold: 'BarlowCondensed_600SemiBold',
  bold: 'BarlowCondensed_700Bold',
  extraBold: 'BarlowCondensed_800ExtraBold',
} as const;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', mono: 'ui-monospace' },
  default: { sans: 'normal', mono: 'monospace' },
  web: { sans: 'var(--font-display)', mono: 'var(--font-mono)' },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Labels are rectangular with small radii; nothing is pill-shaped. */
export const Radius = {
  tag: 6,
  label: 10,
  panel: 14,
} as const;

/** Minimum touch target (Android 48dp; also above iOS's 44pt). */
export const TouchTarget = 48;

/** The JS tab bar sits below content, so screens need no extra bottom inset for it. */
export const BottomTabInset = 0;
export const MaxContentWidth = 800;
