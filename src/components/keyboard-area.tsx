import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, type ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

/** Keeps a screen's content and its pinned button above the keyboard on iPhone and Android. */
export function KeyboardArea({ children }: { children: ReactNode }) {
  // Pushed screens start below the navigation bar, which the keyboard sums must include.
  // Tab screens have no navigation bar, so there is no height to read.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
