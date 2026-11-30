import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type PanelProps = {
  title: string;
  body?: string;
  children?: ReactNode;
};

/** A label-stock panel with a condensed title: settings groups, tips, notes. */
export function Panel({ title, body, children }: PanelProps) {
  const theme = useTheme();
  return (
    <View
      style={[styles.panel, { backgroundColor: theme.backgroundElement, borderColor: theme.line }]}>
      <ThemedText type="title" accessibilityRole="header">
        {title}
      </ThemedText>
      {body ? <ThemedText themeColor="textSecondary">{body}</ThemedText> : null}
      {children}
    </View>
  );
}

/** Kept for existing call sites. */
export const PlaceholderCard = Panel;

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.panel,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
