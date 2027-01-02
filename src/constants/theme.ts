import '@/global.css';

import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Design tokens for the "Enamel" look: a jadeite fridge door, bottle-green ink, a white interior,
 * and round dishes whose rim colour says how the food is doing (always next to the words).
 *
 * Components read these; screens are made from components. Change a value here and every screen
 * follows. See docs/ui-guide.md.
 */

const palette = {
  jade: '#A6D8BD',
  mint: '#E3F3EA',
  bottle: '#0B3A2B',
  bottleDeep: '#0E3529',
  night: '#071F17',
  white: '#FFFFFF',
} as const;

export const Colors = {
  light: {
    /** The enamel door: screen headers, the eat-first row, empty and error screens. */
    door: palette.jade,
    onDoor: palette.bottle,
    /** The fridge interior: lists, forms and settings sit on this. */
    sheet: palette.white,
    text: palette.bottle,
    textSecondary: '#456658',
    /** Recessed controls: inputs, segmented controls, steppers, placeholders. */
    well: palette.mint,
    /** Pressed rows. */
    pressed: '#EEF8F2',
    /** Hairlines between rows. */
    line: '#D3E7DB',
    /** Outline of a control that must be findable on the sheet. */
    outline: '#6E9482',
    /** The main action, the selected segment, ticks. */
    action: palette.bottle,
    onAction: palette.white,
    danger: '#C2183A',
    /** Dish rims, by state. */
    rimExpired: '#C2183A',
    rimSoon: '#CC6A00',
    rimFresh: '#2B8A5E',
    rimNone: '#8FB3A2',
    /** State words on the sheet. */
    wordExpired: '#C2183A',
    wordSoon: '#8F4A00',
    wordFresh: '#456658',
    /** Inside of every dish, in light and dark: product photos have white backgrounds. */
    dish: palette.white,
    onDish: palette.bottle,
    scrim: 'rgba(4, 28, 20, 0.55)',
  },
  dark: {
    door: palette.bottleDeep,
    onDoor: '#DFF6E9',
    sheet: palette.night,
    text: '#DFF6E9',
    textSecondary: '#9FC8B3',
    well: '#123A2D',
    pressed: '#0D2C21',
    line: '#1D4637',
    outline: '#5C8A76',
    action: palette.jade,
    onAction: palette.bottle,
    danger: '#FF7F87',
    rimExpired: '#FF7F87',
    rimSoon: '#FFB057',
    rimFresh: '#5FC898',
    rimNone: '#5C8A76',
    wordExpired: '#FF8F96',
    wordSoon: '#FFB057',
    wordFresh: '#9FC8B3',
    dish: palette.white,
    onDish: palette.bottle,
    scrim: 'rgba(4, 28, 20, 0.55)',
  },
} as const;

export type Theme = Record<keyof typeof Colors.light, string>;
export type ThemeColor = keyof Theme;

/** Caprasimo (OFL, assets/fonts): screen titles and day words only. Everything else: system font. */
export const DisplayFont = 'Caprasimo';

const display: TextStyle = { fontFamily: DisplayFont, fontWeight: 'normal' };

/** Every text size in the app. Text scales with the phone's font size, so never fix heights. */
export const Type = StyleSheet.create({
  /** Screen title. */
  title: { ...display, fontSize: 38, lineHeight: 46 },
  /** Section title, empty-state title, sheet heading. */
  heading: { ...display, fontSize: 22, lineHeight: 29 },
  /** Day word under a dish. */
  dayWord: { ...display, fontSize: 18, lineHeight: 25 },
  /** A cooking step, read from across the counter. */
  step: { fontSize: 24, lineHeight: 34 },
  body: { fontSize: 17, lineHeight: 24 },
  bodyStrong: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  detail: { fontSize: 15, lineHeight: 21 },
  detailStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
});

export type TypeName = keyof typeof Type;

export const Space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 32 } as const;

/** Screen side margin. */
export const Gutter = Space.xl;

export const Radius = {
  /** Inputs and grouped controls. */
  control: 16,
  /** The rounded top of the sheet. */
  sheet: 28,
  /** Buttons, segments, dishes. */
  round: 999,
} as const;

export const Size = {
  /** Minimum tap target (Android 48dp; above iOS's 44pt). */
  touch: 48,
  button: 54,
  /** Big dish on the door. */
  dishLarge: 108,
  /** Dish in a list row. */
  dishRow: 50,
  /** Content never gets wider than this (tablets, web). */
  maxContent: 640,
} as const;

/** The floating button's shadow, tinted by the ink so it belongs to the door. */
export const FloatShadow: ViewStyle = {
  boxShadow: '0px 6px 18px rgba(6, 40, 28, 0.28)',
};

/** Milliseconds. Motion only says that something moved; Reduce Motion turns it off. */
export const Motion = { settle: 220, enter: 180 } as const;
