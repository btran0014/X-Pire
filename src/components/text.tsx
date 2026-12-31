import { Text, type TextProps } from 'react-native';

import { Type, type ThemeColor, type TypeName } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type AppTextProps = TextProps & {
  /** A size from the type scale in constants/theme.ts. */
  variant?: TypeName;
  color?: ThemeColor;
  center?: boolean;
};

/** All text in the app: a size from the type scale and a colour token. */
export function AppText({
  variant = 'body',
  color = 'text',
  center,
  style,
  ...rest
}: AppTextProps) {
  const theme = useTheme();
  return (
    <Text
      style={[Type[variant], { color: theme[color] }, center && { textAlign: 'center' }, style]}
      {...rest}
    />
  );
}
