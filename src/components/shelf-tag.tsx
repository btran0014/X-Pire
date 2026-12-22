import { StyleSheet, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import type { IsoDate } from '@/lib/dates';
import { tagFace } from '@/lib/tag-face';

import { ThemedText } from './themed-text';

type ShelfTagProps = {
  expiresOn: IsoDate | null;
  /** The background the tag sits on, used for the punched notch. */
  notchColor?: string;
  compact?: boolean;
};

/**
 * The signature: days left set like a shelf price on a notched label. Yellow means use soon,
 * pale green fresh, solid red expired; the word under the figure always says the same thing.
 */
export function ShelfTag({ expiresOn, notchColor, compact }: ShelfTagProps) {
  const theme = useTheme();
  const face = tagFace(expiresOn, useToday());
  const fill = {
    expired: theme.tagExpired,
    soon: theme.tagSoon,
    fresh: theme.tagFresh,
    none: theme.backgroundSelected,
  }[face.tone];
  const ink = {
    expired: theme.onTagExpired,
    soon: theme.onTagSoon,
    fresh: theme.onTagFresh,
    none: theme.textSecondary,
  }[face.tone];

  return (
    <View
      style={[styles.tag, compact && styles.compact, { backgroundColor: fill }]}
      accessible
      accessibilityLabel={face.spoken}>
      <View
        style={[styles.notch, { backgroundColor: notchColor ?? theme.backgroundElement }]}
        importantForAccessibility="no"
      />
      <ThemedText
        type="numeral"
        maxFontSizeMultiplier={1.4}
        style={[{ color: ink }, compact && styles.compactFigure]}>
        {face.figure}
      </ThemedText>
      <ThemedText type="label" maxFontSizeMultiplier={1.4} style={{ color: ink }}>
        {face.unit}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    minWidth: 84,
    alignSelf: 'stretch',
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderTopRightRadius: Radius.label,
    borderBottomRightRadius: Radius.label,
  },
  compact: {
    minWidth: 72,
    minHeight: 60,
    borderRadius: Radius.tag,
  },
  compactFigure: {
    fontSize: 26,
    lineHeight: 26,
  },
  notch: {
    position: 'absolute',
    left: -6,
    top: '50%',
    marginTop: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
