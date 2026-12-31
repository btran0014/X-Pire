import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { BackHandler, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Message, Notice } from '@/components/message';
import { OffCredit } from '@/components/off-credit';
import {
  BottomBar,
  DoorArea,
  DoorBackdrop,
  DoorHeader,
  SheetRow,
  SheetTop,
} from '@/components/screen';
import { Segments, type Segment } from '@/components/segments';
import { AppText } from '@/components/text';
import { TextButton } from '@/components/text-button';
import { Gutter, Space } from '@/constants/theme';
import { EatFirst } from '@/features/items/eat-first';
import { FridgeSkeleton } from '@/features/items/fridge-skeleton';
import { useActiveItems, useDeleteItems, useUpdateItems } from '@/features/items/hooks';
import type { Selection } from '@/features/items/item-press';
import { ItemRow } from '@/features/items/item-row';
import { fridgeShelves, groupItems, isPastGrace } from '@/features/items/logic';
import {
  STORAGE_LABELS,
  STORAGE_LOCATIONS,
  type Item,
  type ItemStatus,
  type StorageLocation,
} from '@/features/items/types';
import { useSettleMotion } from '@/hooks/use-settle-motion';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { describeError } from '@/lib/errors';

type Place = StorageLocation | 'all';

export default function FridgeScreen() {
  const theme = useTheme();
  const today = useToday();
  const motion = useSettleMotion();
  const items = useActiveItems();
  const updateMany = useUpdateItems();
  const deleteMany = useDeleteItems();
  const [place, setPlace] = useState<Place>('all');
  /** Ids ticked in select mode; null when not selecting. */
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);

  // Items past the grace day are on their way out, so they aren't counted or shown.
  const all = useMemo(
    () => (items.data ?? []).filter((i) => !isPastGrace(i, today)),
    [items.data, today],
  );
  const { eatFirst, rest, hasExpired } = useMemo(
    () => fridgeShelves(groupItems(all, { today, storage: place === 'all' ? null : place })),
    [all, place, today],
  );
  const visibleIds = useMemo(() => [...eatFirst, ...rest].map((i) => i.id), [eatFirst, rest]);
  const urgent = useMemo(
    () => fridgeShelves(groupItems(all, { today })).eatFirst.length,
    [all, today],
  );
  const total = all.length;
  // Select mode ends by itself when the fridge empties out, and stays off when it fills again.
  if (selected !== null && total === 0) setSelected(null);
  const selecting = selected !== null && total > 0;

  const places: Segment<Place>[] = [
    { value: 'all' as const, label: 'All', count: total },
    ...STORAGE_LOCATIONS.map((loc) => ({
      value: loc,
      label: STORAGE_LABELS[loc],
      count: all.filter((i) => i.storage === loc).length,
    })),
  ].map(({ value, label, count: n }) => ({
    value,
    label,
    detail: String(n),
    accessibilityLabel: `${label}, ${countItems(n)}`,
  }));

  const stopSelecting = useCallback(() => setSelected(null), []);
  const selection: Selection = useMemo(
    () => ({
      selecting,
      isSelected: (id) => selected?.has(id) ?? false,
      start: (id) => setSelected(new Set([id])),
      toggle: (id) =>
        setSelected((old) => {
          const next = new Set(old ?? []);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        }),
    }),
    [selected, selecting],
  );

  // Only ticked items that are still on screen count (e.g. after switching storage).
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
  const refreshControl = (
    <RefreshControl
      refreshing={pulled}
      onRefresh={() => {
        setPulled(true);
        void items.refetch().finally(() => setPulled(false));
      }}
      tintColor={theme.onDoor}
      colors={[theme.action]}
      progressBackgroundColor={theme.sheet}
    />
  );

  const [bulkError, setBulkError] = useState<string | null>(null);
  const count = chosen.length;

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
      `Delete ${countItems(count)}?`,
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
  if (items.isPending) summary = 'Loading your food…';
  else if (total > 0) {
    summary = `${countItems(total)}, ${urgent > 0 ? `${urgent} to eat first` : 'nothing urgent'}`;
  }
  if (selecting) summary = count > 0 ? `${countItems(count)} selected` : 'Tap items to select them';

  const header = (
    <DoorHeader
      title={selecting ? 'Select' : 'Fridge'}
      summary={summary}
      actions={
        selecting ? (
          <>
            <TextButton
              label={allChosen ? 'Clear' : 'Select all'}
              color="onDoor"
              onPress={() => setSelected(new Set(allChosen ? [] : visibleIds))}
            />
            <TextButton label="Cancel" color="onDoor" onPress={stopSelecting} />
          </>
        ) : (
          <>
            {total > 0 ? (
              <IconButton
                icon="checkbox-multiple-marked-outline"
                label="Select"
                color="onDoor"
                onPress={() => setSelected(new Set())}
              />
            ) : null}
            <IconButton
              icon="plus"
              label="Add an item by hand"
              color="onDoor"
              onPress={() => router.push('/item/new')}
            />
          </>
        )
      }
    />
  );

  if (total === 0) {
    return (
      <DoorBackdrop>
        {header}
        {items.isPending ? (
          <FridgeSkeleton />
        ) : items.isError ? (
          <Message
            title="Couldn't open the fridge"
            body={describeError(items.error, "Couldn't load your items.")}
            refreshControl={refreshControl}>
            <Button label="Try again" onPress={() => void items.refetch()} />
          </Message>
        ) : (
          <Message
            mark
            title="Your fridge is empty"
            body="Scan a grocery receipt and its foods come back with suggested use-by dates."
            refreshControl={refreshControl}>
            <Button
              label="Scan a receipt"
              icon="receipt-text-outline"
              onPress={() => router.push('/scan')}
            />
            <Button
              label="Add by hand"
              icon="plus"
              variant="secondary"
              onPress={() => router.push('/item/new')}
            />
          </Message>
        )}
        {bulkError ? <BulkError message={bulkError} /> : null}
      </DoorBackdrop>
    );
  }

  return (
    <DoorBackdrop>
      {header}
      <View style={styles.flex}>
        {/* Food already in the fridge appears as it is; only food added later fades in. */}
        <LayoutAnimationConfig skipEntering>
          <Animated.FlatList
            style={styles.flex}
            data={rest}
            keyExtractor={(item: Item) => item.id}
            extraData={selection}
            renderItem={({ item }: { item: Item }) => (
              <Animated.View entering={motion.entering} exiting={motion.exiting}>
                <SheetRow>
                  <ItemRow item={item} showStorage={place === 'all'} selection={selection} />
                </SheetRow>
              </Animated.View>
            )}
            itemLayoutAnimation={motion.layout}
            ListHeaderComponent={
              <>
                {eatFirst.length > 0 ? (
                  <DoorArea>
                    <EatFirst items={eatFirst} selection={selection} motion={motion} />
                    {hasExpired ? (
                      <AppText variant="detail" color="onDoor" style={styles.expiredNote}>
                        Expired food leaves your fridge tomorrow, marked as thrown out.
                      </AppText>
                    ) : null}
                  </DoorArea>
                ) : null}
                <SheetTop>
                  <Segments
                    kind="tabs"
                    label="Show food from"
                    options={places}
                    value={place}
                    onChange={setPlace}
                  />
                </SheetTop>
              </>
            }
            ListEmptyComponent={
              <SheetRow>
                <AppText color="textSecondary" center style={styles.nothingHere}>
                  {nothingHere(place, eatFirst.length > 0)}
                </AppText>
              </SheetRow>
            }
            contentContainerStyle={styles.list}
            // The sheet reaches the bottom of the screen even when the list is short.
            ListFooterComponent={
              <SheetRow>
                {all.some((i) => i.image_url) ? (
                  <OffCredit label="Product photos: Open Food Facts (CC BY-SA)" />
                ) : null}
              </SheetRow>
            }
            ListFooterComponentStyle={[styles.listEnd, { backgroundColor: theme.sheet }]}
            refreshControl={refreshControl}
          />
        </LayoutAnimationConfig>
        {selecting ? null : (
          <View style={styles.float} pointerEvents="box-none">
            <Button
              label="Scan receipt"
              icon="receipt-text-outline"
              floating
              onPress={() => router.push('/scan')}
            />
          </View>
        )}
      </View>

      {bulkError && !selecting ? <BulkError message={bulkError} /> : null}
      {selecting ? (
        <BottomBar insetBottom={false}>
          <View style={styles.bulk}>
            <Button
              label="Used it up"
              icon="check"
              grow
              disabled={count === 0}
              onPress={() => setStatus('consumed')}
            />
            <Button
              label="Threw out"
              icon="trash-can-outline"
              variant="secondary"
              grow
              disabled={count === 0}
              onPress={() => setStatus('discarded')}
            />
          </View>
          <Button
            label={count > 0 ? `Delete ${countItems(count)}` : 'Delete'}
            variant="danger"
            disabled={count === 0}
            onPress={() => void onDelete()}
          />
        </BottomBar>
      ) : null}
    </DoorBackdrop>
  );
}

function BulkError({ message }: { message: string }) {
  return (
    <BottomBar insetBottom={false}>
      <Notice tone="danger">{message}</Notice>
    </BottomBar>
  );
}

const countItems = (n: number) => `${n} item${n === 1 ? '' : 's'}`;

function nothingHere(place: Place, hasEatFirst: boolean): string {
  if (place === 'all') return 'That’s everything. Nothing else is in there.';
  const name = STORAGE_LABELS[place].toLowerCase();
  return hasEatFirst ? `Nothing else in the ${name}.` : `Nothing in the ${name}.`;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    flexGrow: 1,
  },
  listEnd: {
    flexGrow: 1,
    // Room for the floating button, so the last row can scroll clear of it.
    paddingBottom: 96,
  },
  expiredNote: {
    paddingHorizontal: Gutter,
    paddingTop: Space.m,
  },
  nothingHere: {
    paddingVertical: Space.xxl,
  },
  float: {
    position: 'absolute',
    right: Space.l,
    bottom: Space.l,
  },
  bulk: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
});
