import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Radius, Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

export type Segment<T extends string | number> = {
  value: T;
  label: string;
  /** Second line, like a count. */
  detail?: string;
  accessibilityLabel?: string;
};

type SegmentsProps<T extends string | number> = {
  /** Names the whole group for screen readers. */
  label: string;
  options: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  /** tabs: switches what is shown. choice: sets a value in a form. */
  kind?: 'tabs' | 'choice';
};

/** Pick one of a few: storage filter, where an item is kept, reminder days. */
export function Segments<T extends string | number>({
  label,
  options,
  value,
  onChange,
  kind = 'choice',
}: SegmentsProps<T>) {
  const theme = useTheme();
  // Large text: two or three per line instead of squeezing all of them into one.
  const many = options.length > 4;
  const wrap = useWindowDimensions().fontScale >= (many ? 1.1 : 1.35);

  return (
    <View
      accessibilityRole={kind === 'tabs' ? 'tablist' : 'radiogroup'}
      accessibilityLabel={label}
      style={[styles.track, wrap && styles.wrap, { backgroundColor: theme.well }]}>
      {options.map((option) => {
        const selected = option.value === value;
        const fg = selected ? theme.onAction : theme.text;
        return (
          <Pressable
            key={option.value}
            accessibilityRole={kind === 'tabs' ? 'tab' : 'radio'}
            accessibilityState={kind === 'tabs' ? { selected } : { checked: selected }}
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              wrap && styles.wrapped,
              wrap && many && styles.wrappedMany,
              {
                backgroundColor: selected ? theme.action : 'transparent',
                opacity: pressed && !selected ? 0.6 : 1,
              },
            ]}>
            <AppText variant="detailStrong" center numberOfLines={1} style={{ color: fg }}>
              {option.label}
            </AppText>
            {option.detail ? (
              <AppText variant="detail" center style={[styles.detail, { color: fg }]}>
                {option.detail}
              </AppText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: Space.xs,
    borderRadius: Radius.sheet,
  },
  wrap: {
    flexWrap: 'wrap',
  },
  segment: {
    flex: 1,
    minHeight: Size.touch,
    paddingHorizontal: Space.xs,
    paddingVertical: Space.xs,
    borderRadius: Radius.sheet - Space.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapped: {
    flex: 0,
    flexGrow: 1,
    flexBasis: '48%',
  },
  wrappedMany: {
    flexBasis: '30%',
  },
  detail: {
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
});
