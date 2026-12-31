import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Gutter, Radius, Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { KeyboardArea } from './keyboard-area';
import { AppText } from './text';

/**
 * The two surfaces every screen is made of: the enamel door on top and the white sheet inside.
 * It sits behind the scrolling content, so pulling past either end shows the right colour.
 */
export function DoorBackdrop({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.flex, { backgroundColor: theme.door }]}>
      <View style={[styles.backdropSheet, { backgroundColor: theme.sheet }]} />
      {children}
    </View>
  );
}

/** Title, one line of summary, and up to two actions, on the door. Tab screens use this. */
export function DoorHeader({
  title,
  summary,
  actions,
}: {
  title: string;
  summary?: string;
  actions?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: theme.door }}>
      <View style={[styles.header, styles.column]}>
        <View style={styles.titleRow}>
          <AppText
            variant="title"
            color="onDoor"
            accessibilityRole="header"
            // Already very large, and it stays on screen: past this it would push out the content.
            maxFontSizeMultiplier={1.4}
            style={styles.title}>
            {title}
          </AppText>
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
        {summary ? (
          <AppText color="onDoor" accessibilityLiveRegion="polite">
            {summary}
          </AppText>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

/** Content on the door inside a list's header: full-width colour, normal content width. */
export function DoorArea({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ backgroundColor: theme.door }}>
      <View style={[styles.column, styles.doorArea]}>{children}</View>
    </View>
  );
}

/** The rounded top of the sheet. Lists put it in their header; SheetScreen adds it for you. */
export function SheetTop({ children }: { children?: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ backgroundColor: theme.door }}>
      <View style={[styles.sheetTop, { backgroundColor: theme.sheet }]}>
        <View style={[styles.column, styles.gutter]}>{children}</View>
      </View>
    </View>
  );
}

/** Content width and side margins for one list row or block on the sheet. */
export function SheetRow({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ backgroundColor: theme.sheet }}>
      <View style={[styles.column, styles.gutter]}>{children}</View>
    </View>
  );
}

type SheetScreenProps = {
  /** Fixed header: a DoorHeader on tab screens. Pushed screens have the navigation bar. */
  header?: ReactNode;
  /** Content on the door, above the sheet. Scrolls away. */
  door?: ReactNode;
  /** Pinned under the content: a BottomBar with the main action. */
  footer?: ReactNode;
  children: ReactNode;
};

/** A scrolling screen: door on top, sheet with your content, optional pinned footer. */
export function SheetScreen({ header, door, footer, children }: SheetScreenProps) {
  const theme = useTheme();
  return (
    <DoorBackdrop>
      {header}
      <KeyboardArea>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.grow}
          keyboardShouldPersistTaps="handled"
          // iOS: keep content below the navigation header instead of under it.
          contentInsetAdjustmentBehavior="automatic">
          {door ? (
            <View style={{ backgroundColor: theme.door }}>
              <View style={[styles.column, styles.door]}>{door}</View>
            </View>
          ) : null}
          <View style={[styles.grow, { backgroundColor: theme.door }]}>
            <View style={[styles.sheet, { backgroundColor: theme.sheet }]}>
              <View style={[styles.column, styles.gutter, styles.content]}>{children}</View>
            </View>
          </View>
        </ScrollView>
        {footer}
      </KeyboardArea>
    </DoorBackdrop>
  );
}

/** Pinned to the bottom of the screen: the main action, and anything that explains it. */
export function BottomBar({
  children,
  insetBottom = true,
}: {
  children: ReactNode;
  /** Off on tab screens, where the tab bar already covers the phone's bottom edge. */
  insetBottom?: boolean;
}) {
  const theme = useTheme();
  return (
    <SafeAreaView
      edges={insetBottom ? ['bottom'] : []}
      style={[styles.bottomBar, { backgroundColor: theme.sheet, borderTopColor: theme.line }]}>
      <View style={[styles.column, styles.gutter, styles.bottomContent]}>{children}</View>
    </SafeAreaView>
  );
}

/** A titled group on the sheet. Groups are separated by space, not boxes. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  grow: {
    flexGrow: 1,
  },
  column: {
    width: '100%',
    maxWidth: Size.maxContent,
    alignSelf: 'center',
  },
  gutter: {
    paddingHorizontal: Gutter,
  },
  backdropSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '50%',
  },
  header: {
    paddingLeft: Gutter,
    paddingRight: Space.s,
    paddingTop: Space.s,
    paddingBottom: Space.l,
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    minHeight: Size.touch,
  },
  title: {
    flexGrow: 1,
    flexShrink: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  doorArea: {
    paddingBottom: Space.xl,
  },
  door: {
    paddingHorizontal: Gutter,
    paddingTop: Space.s,
    paddingBottom: Space.xl,
  },
  sheetTop: {
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingTop: Space.l,
    paddingBottom: Space.s,
  },
  sheet: {
    flexGrow: 1,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingTop: Space.xl + Space.xs,
    paddingBottom: Space.xxl,
  },
  content: {
    gap: Space.xl,
  },
  bottomBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bottomContent: {
    gap: Space.s,
    paddingVertical: Space.m,
  },
  section: {
    gap: Space.m,
    paddingBottom: Space.l,
  },
});
