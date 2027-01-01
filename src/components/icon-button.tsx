import { Pressable, StyleSheet } from 'react-native';

import { Radius, Size, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';

type IconButtonProps = {
  icon: IconName;
  /** What it does, for screen readers. Required: there is no visible text. */
  label: string;
  onPress: () => void;
  color?: ThemeColor;
  expanded?: boolean;
};

/** A round icon-only button. Only for actions people know by their icon. */
export function IconButton({ icon, label, onPress, color = 'text', expanded }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { opacity: pressed ? 0.55 : 1 }]}>
      <Icon name={icon} size={27} color={theme[color]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: Size.touch,
    height: Size.touch,
    borderRadius: Radius.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
