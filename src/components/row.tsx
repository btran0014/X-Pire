import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type PressableProps,
} from 'react-native';

import { Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { AppText } from './text';

type RowProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  detail?: string | null;
  /** What sits on the left: a Dish, a TickMark, or an icon name. */
  leading?: ReactNode;
  icon?: IconName;
  /** What sits on the right. Moves under the text when the phone uses very large text. */
  trailing?: ReactNode;
  /** A second button at the end of the row. Outside the row's own press area, so both work. */
  aside?: ReactNode;
  danger?: boolean;
  busy?: boolean;
  /** No line under the last row of a group. */
  last?: boolean;
};

/** One line in any list: food, search results, suggestions, settings actions. */
export function Row({
  title,
  detail,
  leading,
  icon,
  trailing,
  aside,
  danger,
  busy,
  last,
  disabled,
  ...rest
}: RowProps) {
  const theme = useTheme();
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const color = danger ? 'danger' : 'text';

  return (
    <View
      style={[
        styles.line,
        {
          borderBottomColor: theme.line,
          borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
        },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
        disabled={disabled || busy}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: pressed ? theme.pressed : theme.sheet,
            opacity: disabled ? 0.45 : 1,
          },
        ]}
        {...rest}>
        {leading}
        {icon ? <Icon name={icon} size={24} color={theme[color]} /> : null}
        <View style={[styles.main, stacked && styles.stacked]}>
          <View style={styles.text}>
            <AppText variant="bodyStrong" color={color} numberOfLines={stacked ? undefined : 2}>
              {title}
            </AppText>
            {detail ? (
              <AppText variant="detail" color="textSecondary">
                {detail}
              </AppText>
            ) : null}
          </View>
          {busy ? <ActivityIndicator color={theme.text} /> : trailing}
        </View>
      </Pressable>
      {aside ? <View style={styles.aside}>{aside}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  aside: {
    // Lines the button's picture up with the margin; its touch area reaches past it.
    marginRight: -Space.m,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.l - 2,
    minHeight: Size.touch + Space.s,
    paddingVertical: Space.s + 2,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.m,
  },
  stacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: Space.xs,
  },
  text: {
    flexGrow: 1,
    flexShrink: 1,
    gap: 1,
  },
});
