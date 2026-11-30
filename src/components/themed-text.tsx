import { StyleSheet, Text, type TextProps } from 'react-native';

import { DisplayFonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * One small scale; rank comes from weight and case more than size.
 * - display / title: Barlow Condensed, the shelf-label voice (screen and section titles)
 * - default / small / smallBold: system sans for reading
 * - label: small uppercase system sans for tabs, units, field names
 * - numeral: the tag's days-left figure
 */
export type ThemedTextProps = TextProps & {
  type?: 'display' | 'title' | 'subtitle' | 'default' | 'small' | 'smallBold' | 'label' | 'numeral';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  display: {
    fontFamily: DisplayFonts.bold,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: 0.2,
  },
  title: {
    fontFamily: DisplayFonts.bold,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: 0.2,
  },
  /** Alias kept for screens that still say subtitle: same as display. */
  subtitle: {
    fontFamily: DisplayFonts.bold,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: 0.2,
  },
  default: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '500',
  },
  small: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500',
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  numeral: {
    fontFamily: DisplayFonts.extraBold,
    fontSize: 32,
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
  },
});
