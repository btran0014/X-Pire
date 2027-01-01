import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { FloatShadow, Radius, Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { AppText } from './text';

type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  /**
   * primary: the one main action on a screen. secondary: anything else.
   * danger: destroys data, and should ask first.
   */
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: IconName;
  loading?: boolean;
  /** Share a row equally with other buttons. */
  grow?: boolean;
  /** Hovers over a list. The screen positions it. */
  floating?: boolean;
};

export function Button({
  label,
  variant = 'primary',
  icon,
  loading,
  disabled,
  grow,
  floating,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = disabled || loading;
  const look = {
    primary: { bg: theme.action, fg: theme.onAction },
    secondary: { bg: theme.well, fg: theme.text },
    danger: { bg: theme.well, fg: theme.danger },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        grow && styles.grow,
        floating && FloatShadow,
        {
          backgroundColor: look.bg,
          opacity: isDisabled && !loading ? 0.45 : pressed ? 0.82 : 1,
        },
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={look.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} color={look.fg} size={22} /> : null}
          <AppText variant="bodyStrong" center style={[styles.label, { color: look.fg }]}>
            {label}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: Size.button,
    paddingHorizontal: Space.l,
    paddingVertical: Space.s,
    borderRadius: Radius.round,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.s,
  },
  // Starts at the width of its words, so buttons that don't fit side by side wrap to new lines.
  grow: {
    flexGrow: 1,
  },
  label: {
    flexShrink: 1,
  },
});
