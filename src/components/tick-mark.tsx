import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';

/** The round tick used wherever things are picked. The pressable around it carries the label. */
export function TickMark({ ticked, style }: { ticked: boolean; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width: 28,
          height: 28,
          borderRadius: Radius.round,
          borderWidth: 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: ticked ? theme.action : theme.sheet,
          borderColor: ticked ? theme.action : theme.outline,
        },
        style,
      ]}>
      {ticked ? <Icon name="check-bold" size={16} color={theme.onAction} /> : null}
    </View>
  );
}
