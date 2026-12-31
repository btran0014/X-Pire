import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Gutter, Radius, Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { IconButton } from './icon-button';

type BottomSheetProps = {
  open: boolean;
  onClose: () => void;
  /** Sits beside the close button. */
  header: ReactNode;
  children: ReactNode;
};

/**
 * A short look at something without leaving the screen. Closes with its button, a tap outside,
 * or Android's back button.
 */
export function BottomSheet({ open, onClose, header, children }: BottomSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={open}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={useReducedMotion() ? 'none' : 'fade'}
      onRequestClose={onClose}>
      <View style={[styles.screen, { backgroundColor: theme.scrim }]}>
        {/* Screen readers have the close button, so they skip this. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { backgroundColor: theme.sheet, paddingBottom: insets.bottom + Space.l },
          ]}>
          <View style={styles.header}>
            <View style={styles.flex}>{header}</View>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  flex: {
    flex: 1,
  },
  sheet: {
    width: '100%',
    maxWidth: Size.maxContent,
    maxHeight: '85%',
    alignSelf: 'center',
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.s,
    paddingLeft: Gutter,
    paddingRight: Space.s,
    paddingTop: Space.l,
  },
  scroll: {
    flexGrow: 0,
  },
  content: {
    gap: Space.l,
    paddingHorizontal: Gutter,
    paddingTop: Space.l,
  },
});
