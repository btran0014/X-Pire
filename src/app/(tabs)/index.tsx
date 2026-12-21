import { router } from 'expo-router';
import { useMemo, useState, type ReactElement } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  useReducedMotion,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AisleTabs, type AisleTab } from '@/components/aisle-tabs';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useActiveItems } from '@/features/items/hooks';
import { ItemRow } from '@/features/items/item-row';
import { groupItems } from '@/features/items/logic';
import { STORAGE_LABELS, STORAGE_LOCATIONS, type StorageLocation } from '@/features/items/types';
import { useTheme } from '@/hooks/use-theme';
import { daysUntil } from '@/lib/dates';
import { describeError } from '@/lib/errors';

type Aisle = StorageLocation | 'all';

// The one authored motion: rows settle into place as items are used up or added.
// Reduce Motion (Android: "Remove animations") turns all three off by not passing them at all:
// with ReduceMotion.System instead, a newly added row stayed invisible on Android.
const motion = {
  layout: LinearTransition.duration(220),
  entering: FadeIn.duration(180),
  exiting: FadeOut.duration(160),
};
const still = { layout: undefined, entering: undefined, exiting: undefined };

export default function FridgeScreen() {
  const theme = useTheme();
  const { layout, entering, exiting } = useReducedMotion() ? still : motion;
  const items = useActiveItems();
  const [aisle, setAisle] = useState<Aisle>('all');

  const all = useMemo(() => items.data ?? [], [items.data]);
  const rows = useMemo(
    () => groupItems(all, { storage: aisle === 'all' ? null : aisle }).flatMap((s) => s.data),
    [all, aisle],
  );
  const total = all.length;
  const dueThisWeek = all.filter((i) => daysUntil(i.expires_on) <= 7).length;

  const tabs: AisleTab<Aisle>[] = [
    { value: 'all', label: 'All', count: total },
    ...STORAGE_LOCATIONS.map((loc) => ({
      value: loc,
      label: STORAGE_LABELS[loc],
      count: all.filter((i) => i.storage === loc).length,
    })),
  ];

  let summary = 'Nothing tracked yet';
  if (total > 0) {
    summary = `${total} item${total === 1 ? '' : 's'}`;
    summary += dueThisWeek > 0 ? ` · ${dueThisWeek} need you this week` : ' · all fresh';
  }

  let empty: ReactElement | undefined;
  if (items.isPending) {
    empty = <ActivityIndicator color={theme.tint} style={styles.spinner} />;
  } else if (items.isError) {
    empty = (
      <View style={styles.empty}>
        <ThemedText themeColor="danger" style={styles.centerText}>
          {describeError(items.error, "Couldn't load your items.")}
        </ThemedText>
        <Button label="Try again" variant="secondary" onPress={() => void items.refetch()} />
      </View>
    );
  } else if (total === 0) {
    empty = (
      <View style={styles.empty}>
        <ThemedText type="title" style={styles.centerText}>
          Nothing on the shelf
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centerText}>
          Scan your grocery receipt and every line gets a use-by tag. Or add one thing by hand.
        </ThemedText>
        <Button
          label="Add by hand"
          icon="pencil-plus-outline"
          variant="secondary"
          onPress={() => router.push('/item/new')}
        />
      </View>
    );
  } else if (rows.length === 0) {
    empty = (
      <View style={styles.empty}>
        <ThemedText themeColor="textSecondary" style={styles.centerText}>
          Nothing in the {STORAGE_LABELS[aisle as StorageLocation].toLowerCase()}.
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={[
          styles.headerBand,
          { backgroundColor: theme.backgroundElement, borderColor: theme.line },
        ]}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.flex}>
              <ThemedText type="display" accessibilityRole="header">
                Fridge
              </ThemedText>
              <ThemedText themeColor="textSecondary">{summary}</ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add an item by hand"
              onPress={() => router.push('/item/new')}
              style={({ pressed }) => [
                styles.addButton,
                { borderColor: theme.line, opacity: pressed ? 0.6 : 1 },
              ]}>
              <Icon name="plus" size={26} color={theme.text} />
            </Pressable>
          </View>
        </View>
        {total > 0 ? (
          <View style={styles.tabs}>
            <AisleTabs tabs={tabs} value={aisle} onChange={setAisle} />
          </View>
        ) : null}
      </SafeAreaView>

      {/* Rows already on the shelf appear as they are; only items added later fade in. */}
      <LayoutAnimationConfig key={aisle} skipEntering>
        <Animated.FlatList
          style={styles.flex}
          data={rows}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Animated.View entering={entering} exiting={exiting}>
              <ItemRow item={item} showStorage={aisle === 'all'} />
            </Animated.View>
          )}
          itemLayoutAnimation={layout}
          ListEmptyComponent={empty}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={items.isRefetching}
              onRefresh={() => void items.refetch()}
              tintColor={theme.tint}
              colors={[theme.tint]}
            />
          }
        />
      </LayoutAnimationConfig>

      <View style={styles.scanDock}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/scan')}
          style={({ pressed }) => [
            styles.scanBar,
            { backgroundColor: theme.tint, transform: [{ scale: pressed ? 0.985 : 1 }] },
          ]}>
          <Icon name="receipt-text-outline" size={22} color={theme.onTint} />
          <ThemedText type="default" style={[styles.scanText, { color: theme.onTint }]}>
            Scan a receipt
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  headerBand: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  header: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  addButton: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.label,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  list: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  separator: {
    height: 10,
  },
  scanDock: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  scanBar: {
    minHeight: 56,
    borderRadius: Radius.panel - 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  scanText: {
    fontSize: 17,
    fontWeight: '800',
  },
  spinner: {
    marginTop: Spacing.five,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.five,
    paddingHorizontal: Spacing.four,
  },
  centerText: {
    textAlign: 'center',
  },
});
