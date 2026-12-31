import { useEffect } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { Dish } from '@/components/dish';
import { FieldError, FieldRow } from '@/components/field';
import { IconButton } from '@/components/icon-button';
import { Notice } from '@/components/message';
import { Segments } from '@/components/segments';
import { Stepper } from '@/components/stepper';
import { AppText } from '@/components/text';
import { TickMark } from '@/components/tick-mark';
import { Radius, Size, Space, Type } from '@/constants/theme';
import { DayWord } from '@/features/items/item-row';
import { STORAGE_LABELS, STORAGE_LOCATIONS } from '@/features/items/types';
import { useBarcodeProduct } from '@/features/products/lookup';
import { openBarcodeScanner, openProductSearch } from '@/features/products/picker';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { freshness } from '@/lib/freshness';

import { clearedProduct, productChanges, type ReviewRow } from './review';

const STORAGE_OPTIONS = STORAGE_LOCATIONS.map((value) => ({ value, label: STORAGE_LABELS[value] }));

type ReviewLineProps = {
  row: ReviewRow;
  purchasedOn: string;
  error?: string;
  /** Show every control, not just the name, date and tick. */
  open: boolean;
  onToggleOpen: () => void;
  onChange: (changes: Partial<ReviewRow>) => void;
};

/** One line from the receipt: tick, dish, editable name, days left, and the rest on request. */
export function ReviewLine({
  row,
  purchasedOn,
  error,
  open,
  onToggleOpen,
  onChange,
}: ReviewLineProps) {
  const theme = useTheme();
  const today = useToday();

  // A barcode printed on the receipt resolves to the exact product (photo, brand, name). Once only:
  // the list unmounts lines that scroll away, and applying it again would undo the user's edits.
  const printed = useBarcodeProduct(row.barcode && !row.productApplied ? row.barcode : null);
  useEffect(() => {
    if (printed.data) onChange(productChanges(printed.data));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply once when the lookup lands
  }, [printed.data]);

  const state = freshness(row.expiresOn ?? null, today);
  const name = row.name || 'this item';
  const details = [
    STORAGE_LABELS[row.storage],
    row.quantity > 1 ? `×${row.quantity}` : null,
    row.expiresOn ? sourceName(row) : null,
  ].filter(Boolean);

  return (
    <View style={[styles.line, { borderBottomColor: theme.line }]}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: row.include }}
          accessibilityLabel={`Add ${name}`}
          onPress={() => onChange({ include: !row.include })}
          style={styles.tick}>
          <TickMark ticked={row.include} />
        </Pressable>
        <Dish
          name={row.name}
          imageUrl={row.imageUrl}
          emoji={row.emoji}
          tone={row.include ? state.tone : 'none'}
          style={{ opacity: row.include ? 1 : 0.5 }}
        />
        <View style={styles.words}>
          <TextInput
            value={row.name}
            // A renamed line drops the AI's emoji, so the picture follows the new name.
            onChangeText={(text) => onChange({ name: text, emoji: null })}
            editable={row.include}
            maxLength={100}
            multiline
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            accessibilityLabel="Item name"
            selectionColor={theme.rimFresh}
            style={[
              Type.bodyStrong,
              styles.name,
              row.include
                ? { color: theme.text, backgroundColor: theme.well }
                : { color: theme.textSecondary },
            ]}
          />
          {row.include ? (
            <View style={styles.facts}>
              <DayWord tone={state.tone}>{state.word}</DayWord>
              <AppText variant="detail" color="textSecondary">
                {details.join(' · ')}
              </AppText>
            </View>
          ) : (
            <AppText variant="detail" color="textSecondary" style={styles.facts}>
              Skipped
            </AppText>
          )}
        </View>
        {row.include ? (
          <IconButton
            icon={open ? 'chevron-up' : 'chevron-down'}
            label={open ? `Hide details for ${name}` : `Edit details for ${name}`}
            expanded={open}
            onPress={onToggleOpen}
          />
        ) : null}
      </View>

      {row.doubt ? <Notice announce={false}>{`AI isn't sure: ${row.doubt}`}</Notice> : null}
      {row.include && error ? <FieldError>{error}</FieldError> : null}

      {row.include && open ? (
        <View style={styles.details}>
          <DateField
            label="Use by"
            value={row.expiresOn ?? null}
            minimumDate={purchasedOn}
            onChange={(expiresOn) => onChange({ expiresOn, expirySource: 'manual' })}
          />
          <AppText variant="detail" color="textSecondary">
            {sourceLabel(row)}
          </AppText>
          <Segments
            label="Stored in"
            options={STORAGE_OPTIONS}
            value={row.storage}
            onChange={(storage) => onChange({ storage })}
          />
          <FieldRow label="Quantity">
            <Stepper value={row.quantity} onChange={(quantity) => onChange({ quantity })} />
          </FieldRow>

          {row.barcode && printed.isFetching ? <Notice tone="busy">Finding product…</Notice> : null}
          <View style={styles.actions}>
            <Button
              label="Scan barcode"
              icon="barcode-scan"
              variant="secondary"
              grow
              onPress={() => openBarcodeScanner((product) => onChange(productChanges(product)))}
            />
            <Button
              label={row.imageUrl ? 'Change product' : 'Find product'}
              icon="magnify"
              variant="secondary"
              grow
              onPress={() =>
                openProductSearch([row.brand, row.name].filter(Boolean).join(' '), (product) =>
                  onChange(productChanges(product)),
                )
              }
            />
            {row.barcode || row.imageUrl ? (
              <Button
                label="Use generic"
                icon="close"
                variant="secondary"
                grow
                onPress={() => onChange(clearedProduct)}
              />
            ) : null}
          </View>
          {row.photoGuess ? (
            <AppText variant="detail" color="textSecondary">
              Photo found by name. If it’s the wrong product, tap Use generic.
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const sourceName = (row: ReviewRow) =>
  row.expirySource === 'manual'
    ? 'Your date'
    : row.expirySource === 'foodkeeper'
      ? 'USDA estimate'
      : 'AI estimate';

function sourceLabel(row: ReviewRow): string {
  if (row.expirySource === 'manual') return row.note && !row.expiresOn ? row.note : 'Your date';
  const base = row.expirySource === 'foodkeeper' ? 'USDA estimate (FoodKeeper)' : 'AI estimate';
  return row.note ? `${base} · ${row.note}` : base;
}

const styles = StyleSheet.create({
  line: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: Space.s,
    gap: Space.s,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s,
  },
  tick: {
    width: Size.touch,
    height: Size.touch,
    marginLeft: -Space.m + 2,
    marginRight: -Space.s,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: {
    flex: 1,
    gap: Space.xs,
  },
  name: {
    padding: 0,
    paddingVertical: Space.s,
    paddingHorizontal: Space.m,
    borderRadius: Radius.control / 2,
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: Space.s,
    paddingHorizontal: Space.m,
  },
  details: {
    gap: Space.m,
    paddingBottom: Space.l,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
});
