import { Tabs } from 'expo-router';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Space } from '@/constants/theme';
import { ASSISTANT_NAME } from '@/features/assistant/types';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';

/** The app's sections. Add a tab: a file in src/app/(tabs) and a line here. */
const TABS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Kitchen', icon: 'pot-steam-outline', iconActive: 'pot-steam' },
  { name: 'scan', title: 'Scan', icon: 'receipt-text-outline', iconActive: 'receipt-text' },
  { name: 'assistant', title: ASSISTANT_NAME, icon: 'chat-outline', iconActive: 'chat' },
  { name: 'settings', title: 'Settings', icon: 'cog-outline', iconActive: 'cog' },
];

/** One shared bottom bar on iPhone, Android and web, so the app looks the same everywhere. */
export default function AppTabs() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // Android enlarges the labels with the phone's text size, so the bar grows with them.
  const { fontScale } = useWindowDimensions();
  const extra = Platform.OS === 'android' ? 18 * Math.max(0, fontScale - 1) : 0;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Leaves the room to what is being typed.
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: theme.text,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: {
          backgroundColor: theme.sheet,
          borderTopColor: theme.line,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 72 + extra + insets.bottom,
          paddingTop: Space.xs + 2,
          paddingBottom: insets.bottom + Space.xs + 2,
        },
        tabBarLabelStyle: styles.label,
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, focused }) => (
              <Icon name={focused ? tab.iconActive : tab.icon} color={color as string} size={26} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
});
