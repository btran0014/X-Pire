import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState, type ReactElement } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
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
import { useActiveItems, useDeleteItems, useUpdateItems } from '@/features/items/hooks';
import { ItemRow } from '@/features/items/item-row';
import { groupItems, isPastGrace, shelfRows, type ShelfRow } from '@/features/items/logic';
import {
  STORAGE_LABELS,
  STORAGE_LOCATIONS,
  type ItemStatus,
  type StorageLocation,
} from '@/features/items/types';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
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
  const today = useToday();
  const { layout, entering, exiting } = useReducedMotion() ? still : motion;
  const items = useActiveItems();
  const updateMany = useUpdateItems();
  const deleteMany = useDeleteItems();
  const [aisle, setAisle] = useState<Aisle>('all');
  /** Ids ticked in select mode; null when not selecting. */
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);

  // Items past the grace day are on their way out, so they aren't counted or shown.
  const all = useMemo(
    () => (items.data ?? []).filter((i) => !isPastGrace(i, today)),
    [items.data, today],
  );
  const rows = useMemo(
    () => shelfRows(groupItems(all, { today, storage: aisle === 'all' ? null : aisle })),
    [all, aisle, today],
  );
  const visibleIds = useMemo(
    () => rows.flatMap((row) => (row.kind === 'item' ? [row.item.id] : [])),
    [rows],
  );
  const total = all.length;
  // Select mode ends by itself when the fridge empties out, and stays off when it fills again.
  if (selected !== null && total === 0) setSelected(null);
  const selecting = selected !== null && total > 0;
  const dueThisWeek = all.filter((i) => daysUntil(i.expires_on, today) <= 7).length;

  const tabs: AisleTab<Aisle>[] = [
    { value: 'all', label: 'All', count: total },
    ...STORAGE_LOCATIONS.map((loc) => ({
      value: loc,
      label: STORAGE_LABELS[loc],
      count: all.filter((i) => i.storage === loc).length,
    })),
  ];

  const stopSelecting = useCallback(() => setSelected(null), []);
  const startSelecting = useCallback((id: string) => setSelected(new Set([id])), []);
  const toggle = useCallback(
    (id: string) =>
      setSelected((old) => {
        const next = new Set(old ?? []);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    [],
  );

  // Only ticked items that are still on screen count (e.g. after switching aisles).
  const chosen = useMemo(
    () => (selected ? visibleIds.filter((id) => selected.has(id)) : []),
    [selected, visibleIds],
  );
  const allChosen = visibleIds.length > 0 && chosen.length === visibleIds.length;

  // Android back button leaves select mode instead of the screen. Only while this tab is in
  // front: it stays mounted behind the other tabs, where back must keep its usual meaning.
  useFocusEffect(
    useCallback(() => {
      if (!selecting) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        stopSelecting();
        return true;
      });
      return () => sub.remove();
    }, [selecting, stopSelecting]),
  );

  // The spinner is for the user's own pull, not for refreshes in the background.
  const [pulled, setPulled] = useState(false);
  const onPull = () => {
    setPulled(true);
    void items.refetch().finally(() => setPulled(false));
  };

  const [bulkError, setBulkError] = useState<string | null>(null);
  const count = chosen.length;
  const itemsWord = `${count} item${count === 1 ? '' : 's'}`;

  const setStatus = (status: ItemStatus) => {
    setBulkError(null);
    updateMany.mutate(
      { ids: chosen, changes: { status } },
      { onError: (e) => setBulkError(describeError(e, "Couldn't update those items.")) },
    );
    stopSelecting();
  };

  const onDelete = async () => {
    const ok = await confirm(
      `Delete ${itemsWord}?`,
      'They will be removed permanently. To keep them in your history, use "Used it up" or "Threw out" instead.',
      'Delete',
    );
    if (!ok) return;
    setBulkError(null);
    deleteMany.mutate(chosen, {
      onError: (e) => setBulkError(describeError(e, "Couldn't delete those items.")),
    });
    stopSelecting();
  };

  let summary = 'Nothing tracked yet';
  if (total > 0) {
    summary = `${total} item${total === 1 ? '' : 's'}`;
    summary +=
      dueThisWeek > 0
        ? ` · ${dueThisWeek} need${dueThisWeek === 1 ? 's' : ''} you this week`
        : ' · all fresh';
  }
  if (selecting) summary = count > 0 ? `${itemsWord} selected` : 'Tap items to select them';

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
                {selecting ? 'Select' : 'Fridge'}
              </ThemedText>
              <ThemedText themeColor="textSecondary" accessibilityLiveRegion="polite">
                {summary}
              </ThemedText>
            </View>
            {selecting ? (
              <View style={styles.selectActions}>
                <TextButton
                  label={allChosen ? 'Clear' : 'Select all'}
                  onPress={() => setSelected(new Set(allChosen ? [] : visibleIds))}
                />
                <TextButton label="Cancel" onPress={stopSelecting} />
              </View>
            ) : (
              <View style={styles.selectActions}>
                {total > 0 ? (
                  <TextButton label="Select" onPress={() => setSelected(new Set())} />
                ) : null}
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
            )}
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
          keyExtractor={(row: ShelfRow) => row.key}
          extraData={selected}
          renderItem={({ item: row }: { item: ShelfRow }) =>
            row.kind === 'header' ? (
              <Animated.View entering={entering} exiting={exiting} style={styles.sectionHeader}>
                <ThemedText
                  type="small"
                  accessibilityRole="header"
                  style={[styles.sectionTitle, { color: theme.expired }]}>
                  {row.title}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {row.note}
                </ThemedText>
              </Animated.View>
            ) : (
              <Animated.View entering={entering} exiting={exiting}>
                <ItemRow
                  item={row.item}
                  showStorage={aisle === 'all'}
                  selecting={selecting}
                  selected={selecting && (selected?.has(row.item.id) ?? false)}
                  onToggle={toggle}
                  onStartSelecting={startSelecting}
                />
              </Animated.View>
            )
          }
          itemLayoutAnimation={layout}
          ListEmptyComponent={empty}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={pulled}
              onRefresh={onPull}
              tintColor={theme.tint}
              colors={[theme.tint]}
            />
          }
        />
      </LayoutAnimationConfig>

      <View style={styles.scanDock}>
        {bulkError && !selecting ? (
          <ThemedText themeColor="danger" style={[styles.centerText, styles.bulkError]}>
            {bulkError}
          </ThemedText>
        ) : null}
        {selecting ? (
          <View style={styles.bulkRow}>
            <View style={styles.flex}>
              <Button
                label="Used it up"
                icon="check"
                variant="secondary"
                disabled={count === 0}
                onPress={() => setStatus('consumed')}
              />
            </View>
            <View style={styles.flex}>
              <Button
                label="Threw out"
                icon="trash-can-outline"
                variant="secondary"
                disabled={count === 0}
                onPress={() => setStatus('discarded')}
              />
            </View>
          </View>
        ) : null}
        {selecting ? (
          <Button
            label={count > 0 ? `Delete ${itemsWord}` : 'Delete'}
            icon="delete-outline"
            variant="danger"
            disabled={count === 0}
            onPress={onDelete}
          />
        ) : (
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
        )}
      </View>
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

/** A plain word button for the select-mode header. */
function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.textButton, { opacity: pressed ? 0.6 : 1 }]}>
      <ThemedText style={[styles.textButtonLabel, { color: theme.tint }]}>{label}</ThemedText>
    </Pressable>
  );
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
  selectActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  textButton: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  textButtonLabel: {
    fontWeight: '700',
  },
  sectionHeader: {
    gap: 2,
    paddingHorizontal: Spacing.one,
  },
  sectionTitle: {
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  bulkRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  bulkError: {
    marginBottom: Spacing.two,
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
