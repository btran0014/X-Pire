import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { DateField } from '@/components/date-field';
import { Icon } from '@/components/icon';
import { ItemAvatar } from '@/components/item-avatar';
import { OffCredit } from '@/components/off-credit';
import { ShelfTag } from '@/components/shelf-tag';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useAddItems } from '@/features/items/hooks';
import { STORAGE_LABELS, STORAGE_LOCATIONS } from '@/features/items/types';
import type { ScanResult } from '@/features/scan/api';
import { useBarcodeProduct } from '@/features/products/lookup';
import { openBarcodeScanner, openProductSearch } from '@/features/products/picker';
import {
  clearedProduct,
  productChanges,
  rowsToItems,
  scanKey,
  toReviewRows,
  type ReviewRow,
} from '@/features/scan/review';
import { useAutoPhotos } from '@/features/scan/use-auto-photos';
import { useTheme } from '@/hooks/use-theme';
import { describeError } from '@/lib/errors';

export default function ReviewScreen() {
  const { receiptId } = useLocalSearchParams<{ receiptId: string }>();
  const queryClient = useQueryClient();
  const [result] = useState(() => queryClient.getQueryData<ScanResult>(scanKey(receiptId)));
  const [initialRows] = useState<ReviewRow[]>(() => (result ? toReviewRows(result) : []));
  const [rows, setRows] = useState<ReviewRow[]>(initialRows);
  // Packaged items without a printed barcode get a photo looked up by name.
  const findingPhotos = useAutoPhotos(initialRows, setRows);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const add = useAddItems();
  const theme = useTheme();

  if (!result) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText style={styles.centerText}>
          This scan is no longer available. Please scan the receipt again.
        </ThemedText>
        <Button label="Back to scan" variant="secondary" onPress={() => router.replace('/scan')} />
      </ThemedView>
    );
  }

  const update = (key: string, changes: Partial<ReviewRow>) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)));
    setErrors(({ [key]: _removed, ...rest }) => rest);
  };

  const included = rows.filter((r) => r.include).length;

  const save = () => {
    const { items, errors: rowErrors } = rowsToItems(rows, result.purchasedOn, result.receiptId);
    setErrors(rowErrors);
    if (Object.keys(rowErrors).length > 0 || items.length === 0) return;
    add.mutate(items, {
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: scanKey(result.receiptId) });
        router.dismissTo('/');
      },
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ThemedView style={styles.flex}>
        <FlatList
          testID="review-list"
          data={rows}
          keyExtractor={(row) => row.key}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.intro}>
              <ThemedText type="title">
                {rows.length} line{rows.length === 1 ? '' : 's'} found
              </ThemedText>
              <ThemedText themeColor="textSecondary">
                Check each tag. Untick anything that isn&apos;t food you keep.
              </ThemedText>
              {findingPhotos ? (
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  accessibilityLiveRegion="polite">
                  Finding product photos…
                </ThemedText>
              ) : null}
            </View>
          }
          renderItem={({ item: row }) => (
            <ReviewCard
              row={row}
              purchasedOn={result.purchasedOn}
              error={errors[row.key]}
              onChange={(changes) => update(row.key, changes)}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListFooterComponent={
            rows.some((r) => r.imageUrl) ? (
              <View style={styles.footerCredit}>
                <OffCredit />
              </View>
            ) : undefined
          }
        />
        <SafeAreaView
          edges={['bottom']}
          style={[
            styles.footer,
            { backgroundColor: theme.backgroundElement, borderTopColor: theme.line },
          ]}>
          {add.isError ? (
            <ThemedText type="small" themeColor="danger">
              {describeError(add.error, `Couldn't save: ${add.error.message}`)}
            </ThemedText>
          ) : null}
          {Object.keys(errors).length > 0 ? (
            <ThemedText type="small" themeColor="danger">
              Fix the highlighted items first.
            </ThemedText>
          ) : null}
          <Button
            icon={included === 0 ? undefined : 'check'}
            label={
              included === 0
                ? 'Nothing selected'
                : `Add ${included} item${included === 1 ? '' : 's'}`
            }
            disabled={included === 0}
            loading={add.isPending}
            onPress={save}
          />
        </SafeAreaView>
      </ThemedView>
    </KeyboardAvoidingView>
  );
}

const STORAGE_ICONS = {
  fridge: 'fridge-variant-outline',
  freezer: 'snowflake',
  pantry: 'cupboard-outline',
} as const;

function ReviewCard({
  row,
  purchasedOn,
  error,
  onChange,
}: {
  row: ReviewRow;
  purchasedOn: string;
  error?: string;
  onChange: (changes: Partial<ReviewRow>) => void;
}) {
  const theme = useTheme();

  // A barcode printed on the receipt resolves to the exact product (photo, brand, name). Once only:
  // the list unmounts cards that scroll away, and applying it again would undo the user's edits.
  const printed = useBarcodeProduct(row.barcode && !row.productApplied ? row.barcode : null);
  useEffect(() => {
    if (printed.data) onChange(productChanges(printed.data));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply once when the lookup lands
  }, [printed.data]);

  const searchQuery = [row.brand, row.name].filter(Boolean).join(' ');

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: error ? theme.danger : theme.line,
          borderWidth: error ? 2 : StyleSheet.hairlineWidth,
        },
      ]}>
      <View style={styles.cardTop}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: row.include }}
          accessibilityLabel={`Add ${row.name || 'this item'}`}
          onPress={() => onChange({ include: !row.include })}
          style={styles.check}>
          <Icon
            name={row.include ? 'checkbox-marked' : 'checkbox-blank-outline'}
            size={26}
            color={row.include ? theme.tint : theme.textSecondary}
          />
        </Pressable>
        <ItemAvatar name={row.name} imageUrl={row.imageUrl} emoji={row.emoji} size={48} />
        <TextInput
          value={row.name}
          // A renamed row drops the AI's emoji, so the picture follows the new name.
          onChangeText={(name) => onChange({ name, emoji: null })}
          editable={row.include}
          maxLength={100}
          multiline
          accessibilityLabel="Item name"
          style={[styles.name, { color: row.include ? theme.text : theme.textSecondary }]}
        />
        {row.include ? (
          <ShelfTag
            expiresOn={row.expiresOn ?? null}
            notchColor={theme.backgroundElement}
            compact
          />
        ) : (
          <ThemedText type="label" themeColor="textSecondary" style={styles.skipped}>
            Skipped
          </ThemedText>
        )}
      </View>

      {row.doubt ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.doubt}>
          {`AI isn't sure: ${row.doubt}`}
        </ThemedText>
      ) : null}

      {row.include ? (
        <View style={[styles.cardBody, { borderTopColor: theme.line }]}>
          <View style={styles.inline}>
            {STORAGE_LOCATIONS.map((loc) => (
              <Chip
                key={loc}
                label={STORAGE_LABELS[loc]}
                icon={STORAGE_ICONS[loc]}
                selected={row.storage === loc}
                onPress={() => onChange({ storage: loc })}
              />
            ))}
          </View>

          <DateField
            label="Use by"
            value={row.expiresOn ?? null}
            minimumDate={purchasedOn}
            onChange={(expiresOn) => onChange({ expiresOn, expirySource: 'manual' })}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {sourceLabel(row)}
          </ThemedText>

          <View style={styles.rowBetween}>
            <ThemedText type="smallBold">Quantity</ThemedText>
            <View style={styles.inline}>
              <Chip
                label=""
                icon="minus"
                accessibilityLabel="One fewer"
                selected={false}
                onPress={() => onChange({ quantity: Math.max(1, row.quantity - 1) })}
              />
              <ThemedText type="title" style={styles.qty}>
                {row.quantity}
              </ThemedText>
              <Chip
                label=""
                icon="plus"
                accessibilityLabel="One more"
                selected={false}
                onPress={() => onChange({ quantity: Math.min(999, row.quantity + 1) })}
              />
            </View>
          </View>

          <View style={styles.inline}>
            {row.barcode && printed.isFetching ? (
              <ThemedText type="small" themeColor="textSecondary">
                Finding product…
              </ThemedText>
            ) : null}
            <Chip
              label="Scan barcode"
              icon="barcode-scan"
              selected={false}
              onPress={() => openBarcodeScanner((product) => onChange(productChanges(product)))}
            />
            <Chip
              label={row.imageUrl ? 'Change product' : 'Find product'}
              icon="magnify"
              selected={false}
              onPress={() =>
                openProductSearch(searchQuery, (product) => onChange(productChanges(product)))
              }
            />
            {row.barcode || row.imageUrl ? (
              <Chip
                label="Use generic"
                icon="close"
                selected={false}
                onPress={() => onChange(clearedProduct)}
              />
            ) : null}
          </View>

          {row.photoGuess ? (
            <ThemedText type="small" themeColor="textSecondary">
              Photo found by name. If it&apos;s the wrong product, tap Use generic.
            </ThemedText>
          ) : null}

          {error ? (
            <ThemedText type="smallBold" themeColor="danger">
              {error}
            </ThemedText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function sourceLabel(row: ReviewRow): string {
  if (row.expirySource === 'manual') return row.note && !row.expiresOn ? row.note : 'Your date';
  const base = row.expirySource === 'foodkeeper' ? 'USDA estimate (FoodKeeper)' : 'AI estimate';
  return row.note ? `${base} · ${row.note}` : base;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  centerText: {
    textAlign: 'center',
  },
  list: {
    padding: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  intro: {
    gap: Spacing.one,
    paddingHorizontal: Spacing.one,
    marginBottom: Spacing.three,
  },
  separator: {
    height: 10,
  },
  card: {
    borderRadius: Radius.label,
    overflow: 'hidden',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 64,
  },
  check: {
    width: TouchTarget,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -Spacing.two,
  },
  name: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    paddingVertical: Spacing.two,
  },
  skipped: {
    width: 72,
    textAlign: 'center',
  },
  doubt: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  cardBody: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerCredit: {
    marginTop: Spacing.three,
  },
  qty: {
    minWidth: 32,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
