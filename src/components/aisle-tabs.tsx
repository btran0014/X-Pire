import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

export type AisleTab<T extends string> = { value: T; label: string; count: number };

type AisleTabsProps<T extends string> = {
  tabs: readonly AisleTab<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** Aisle-style section tabs with counts, so each section's size is visible at a glance. */
export function AisleTabs<T extends string>({ tabs, value, onChange }: AisleTabsProps<T>) {
  const theme = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist">
      {tabs.map((tab) => {
        const selected = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${tab.label}, ${tab.count} item${tab.count === 1 ? '' : 's'}`}
            onPress={() => onChange(tab.value)}
            style={styles.tab}>
            <View style={styles.text}>
              <ThemedText type="smallBold" themeColor={selected ? 'text' : 'textSecondary'}>
                {tab.label}
              </ThemedText>
              <ThemedText
                type="smallBold"
                themeColor={selected ? 'tint' : 'textSecondary'}
                style={styles.count}>
                {tab.count}
              </ThemedText>
            </View>
            <View
              style={[styles.rule, { backgroundColor: selected ? theme.tint : 'transparent' }]}
            />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: Spacing.four,
    paddingHorizontal: Spacing.four,
  },
  tab: {
    minHeight: TouchTarget,
    justifyContent: 'flex-end',
  },
  text: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    paddingBottom: Spacing.two,
  },
  count: {
    fontVariant: ['tabular-nums'],
  },
  rule: {
    height: 3,
    borderRadius: 2,
  },
});
