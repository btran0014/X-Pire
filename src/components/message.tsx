import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
} from 'react-native';

import { Size, Space } from '@/constants/theme';
import { useAnnounce } from '@/hooks/use-announce';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { AppText } from './text';

type MessageProps = {
  title?: string;
  body?: string;
  /** Shows the bowls from the logo above the words. */
  mark?: boolean;
  /** Shows a spinner; the label is read by screen readers. */
  busyLabel?: string;
  refreshControl?: ScrollViewProps['refreshControl'];
  /** Buttons. */
  children?: ReactNode;
};

/** A whole screen on the door that says one thing: loading, empty, an error, a permission. */
export function Message({ title, body, mark, busyLabel, refreshControl, children }: MessageProps) {
  const theme = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: theme.door }}
      contentContainerStyle={styles.message}
      refreshControl={refreshControl}>
      {mark ? <Mark size={112} /> : null}
      {busyLabel ? (
        <ActivityIndicator size="large" color={theme.onDoor} accessibilityLabel={busyLabel} />
      ) : null}
      {title || body ? (
        <View style={styles.words}>
          {title ? (
            <AppText variant="heading" color="onDoor" center accessibilityRole="header">
              {title}
            </AppText>
          ) : null}
          {body ? (
            <AppText color="onDoor" center>
              {body}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </ScrollView>
  );
}

/** The two bowls from the logo, without the background. */
export function Mark({ size }: { size: number }) {
  const dark = useColorScheme() === 'dark';
  return (
    <Image
      source={
        dark
          ? require('@/assets/images/logo-mark-dark.png')
          : require('@/assets/images/logo-mark.png')
      }
      style={{ width: size, height: size }}
      contentFit="contain"
      accessible={false}
    />
  );
}

/** One line of feedback inside a screen: something failed, finished, or is worth knowing. */
export function Notice({
  tone = 'info',
  announce = true,
  children,
}: {
  tone?: 'info' | 'danger' | 'busy';
  /** Screen readers read it out when it appears. Off for notes that were there all along. */
  announce?: boolean;
  children: string;
}) {
  const theme = useTheme();
  useAnnounce(announce ? children : null);
  const color = tone === 'danger' ? 'danger' : 'text';
  return (
    <View style={styles.notice} accessibilityLiveRegion={announce ? 'polite' : 'none'}>
      {tone === 'busy' ? (
        <ActivityIndicator color={theme.text} />
      ) : (
        <Icon
          name={tone === 'danger' ? 'alert-circle-outline' : 'information-outline'}
          size={22}
          color={theme[color]}
        />
      )}
      <AppText color={color} style={styles.noticeText}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  message: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.xl,
    padding: Space.xxl,
  },
  words: {
    gap: Space.s,
    maxWidth: 420,
  },
  actions: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: Size.maxContent / 2,
    gap: Space.m,
  },
  notice: {
    flexDirection: 'row',
    gap: Space.s,
  },
  noticeText: {
    flex: 1,
  },
});
