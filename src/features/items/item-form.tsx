import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { Dish } from '@/components/dish';
import { Field, FieldError, FieldRow, Input } from '@/components/field';
import { Notice } from '@/components/message';
import { OffCredit } from '@/components/off-credit';
import { Row } from '@/components/row';
import { BottomBar, SheetScreen } from '@/components/screen';
import { Segments } from '@/components/segments';
import { Stepper } from '@/components/stepper';
import { AppText } from '@/components/text';
import { Size, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { freshness } from '@/lib/freshness';

import { productItemName, type Product } from '../products/openfoodfacts';
import { openBarcodeScanner, openProductSearch } from '../products/picker';
import { fetchShelfLifeFor } from './api';
import {
  itemFormSchema,
  NO_PRODUCT,
  type ItemFormValues,
  type ProductDetails,
} from './form-schema';
import { useShelfLifeSearch } from './hooks';
import { shelfLifeDisplayName, suggestExpiry } from './logic';
import { STORAGE_LABELS, STORAGE_LOCATIONS, type ShelfLife } from './types';

type ItemFormProps = {
  initialValues: ItemFormValues;
  initialProduct?: ProductDetails;
  submitLabel: string;
  submitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: ItemFormValues, product: ProductDetails) => void;
  /** Quick actions on the door, above the fields (edit screen: used up, threw out). */
  doorActions?: ReactNode;
  /** Extra actions after the fields (edit screen: delete). */
  footer?: ReactNode;
  /** New items: no use-by date until the user picks one or a USDA match supplies it. */
  askForDate?: boolean;
};

type Picked = Pick<ShelfLife, 'source_id' | 'name' | 'subtitle'>;

const STORAGE_OPTIONS = STORAGE_LOCATIONS.map((value) => ({ value, label: STORAGE_LABELS[value] }));

export function ItemForm({
  initialValues,
  initialProduct = NO_PRODUCT,
  submitLabel,
  submitting,
  errorMessage,
  onSubmit,
  doorActions,
  footer,
  askForDate = false,
}: ItemFormProps) {
  const today = useToday();
  const { control, handleSubmit, setValue, formState } = useForm<ItemFormValues>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: initialValues,
  });
  const [name, storage, purchasedOn, expiresOn, expirySource] = useWatch({
    control,
    name: ['name', 'storage', 'purchasedOn', 'expiresOn', 'expirySource'],
  });

  // Whether the use-by date is a real one (chosen, or from USDA), not the form default.
  const [dateTouched, setDateTouched] = useState(!askForDate);
  const [dateMissing, setDateMissing] = useState(false);
  const markDateSet = () => {
    setDateTouched(true);
    setDateMissing(false);
  };

  // Exact product (barcode / Open Food Facts) or generic emoji.
  const [product, setProduct] = useState<ProductDetails>(initialProduct);
  const [startProduct] = useState(initialProduct);
  const changed = formState.isDirty || product !== startProduct;

  // FoodKeeper suggestions while typing a name (or for a picked product's plain name).
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionQuery, setSuggestionQuery] = useState('');
  const [picked, setPicked] = useState<Picked | null>(null);
  const search = useShelfLifeSearch(showSuggestions ? suggestionQuery : '', storage);

  // The picked product's entry for the current storage location (re-fetched when storage changes).
  const pickedEntry = useQuery({
    queryKey: ['shelf_life', 'entry', picked?.source_id, storage],
    queryFn: () => fetchShelfLifeFor(picked!.source_id, storage),
    enabled: picked != null,
    staleTime: Infinity,
  });

  const suggestion =
    picked && pickedEntry.data !== undefined
      ? pickedEntry.data
        ? suggestExpiry(pickedEntry.data, purchasedOn)
        : ({
            kind: 'advice',
            label: `No USDA guidance for ${STORAGE_LABELS[storage].toLowerCase()} storage.`,
          } as const)
      : null;

  // Keep the expiry date in step with the suggestion until the user sets a date themselves.
  const suggestedDate = suggestion?.kind === 'date' ? suggestion.expiresOn : null;
  useEffect(() => {
    if (expirySource !== 'foodkeeper' || !suggestedDate) return;
    setValue('expiresOn', suggestedDate, { shouldValidate: true });
  }, [expirySource, suggestedDate, setValue]);
  const dateSet = dateTouched || (expirySource === 'foodkeeper' && !!suggestedDate);

  const choose = (entry: ShelfLife) => {
    setPicked({ source_id: entry.source_id, name: entry.name, subtitle: entry.subtitle });
    // Keep an exact product's name; otherwise (or if only its barcode is known) use the USDA name.
    const exactProduct = product.barcode && (product.brand || product.imageUrl);
    if (!exactProduct) setValue('name', shelfLifeDisplayName(entry), { shouldValidate: true });
    setValue('expirySource', 'foodkeeper');
    setShowSuggestions(false);
  };

  const applyProduct = (p: Product) => {
    setProduct({ barcode: p.barcode, brand: p.brand, imageUrl: p.imageUrl, emoji: null });
    if (p.name) {
      setValue('name', productItemName(p), { shouldValidate: true });
      // Offer USDA expiry suggestions for the plain product name.
      setSuggestionQuery(p.name);
      setShowSuggestions(true);
    }
  };

  const state = freshness(dateSet ? expiresOn || null : null, today);

  const submit = () => {
    if (!dateSet) setDateMissing(true);
    // Validate everything in one tap, but only save once the date is real.
    void handleSubmit((values) => {
      if (!dateSet) return;
      // A USDA match without a date ("see the package") didn't supply this one.
      const notFromUsda = values.expirySource === 'foodkeeper' && picked && !suggestedDate;
      onSubmit(notFromUsda ? { ...values, expirySource: 'manual' } : values, product);
    })();
  };

  return (
    <SheetScreen
      door={
        <View style={styles.door}>
          <View style={styles.summary}>
            <Dish
              name={name}
              imageUrl={product.imageUrl}
              emoji={product.imageUrl ? null : product.emoji}
              tone={state.tone}
              size={Size.dishLarge}
            />
            <View style={styles.summaryText}>
              <AppText variant="heading" color="onDoor">
                {state.word}
              </AppText>
              <AppText variant="bodyStrong" color="onDoor" numberOfLines={3}>
                {name.trim() || 'New item'}
              </AppText>
              {product.barcode ? (
                <AppText variant="detail" color="onDoor">
                  {[product.brand, `Barcode ${product.barcode}`].filter(Boolean).join(' · ')}
                </AppText>
              ) : null}
            </View>
          </View>
          {doorActions}
        </View>
      }
      footer={
        <BottomBar>
          {errorMessage ? <Notice tone="danger">{errorMessage}</Notice> : null}
          <Button
            label={submitLabel}
            // While editing, the quick actions lead until there is something to save.
            variant={doorActions && !changed ? 'secondary' : 'primary'}
            loading={submitting}
            onPress={submit}
          />
        </BottomBar>
      }>
      <View style={styles.group}>
        <Field label="Name" error={formState.errors.name?.message}>
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <Input
                value={field.value}
                onChangeText={(text) => {
                  field.onChange(text);
                  setSuggestionQuery(text);
                  setShowSuggestions(true);
                  // Recompute the generic emoji from the new name on save.
                  if (!product.imageUrl && product.emoji)
                    setProduct((p) => ({ ...p, emoji: null }));
                  if (picked) {
                    setPicked(null);
                    if (expirySource === 'foodkeeper') setValue('expirySource', 'manual');
                  }
                }}
                onBlur={field.onBlur}
                placeholder="Milk, chicken breast, spinach"
                autoCapitalize="sentences"
                autoCorrect={false}
                returnKeyType="done"
                maxLength={100}
                accessibilityLabel="Item name"
                invalid={!!formState.errors.name}
              />
            )}
          />
        </Field>
        {showSuggestions && suggestionQuery.trim().length >= 2 ? (
          <Suggestions loading={search.isFetching} results={search.data ?? []} onChoose={choose} />
        ) : null}
      </View>

      <Field
        label="Exact product"
        hint={product.barcode ? null : 'Optional. Fills in the name and shows its photo.'}>
        <View style={styles.wrapRow}>
          <Button
            label="Scan barcode"
            icon="barcode-scan"
            variant="secondary"
            grow
            onPress={() => openBarcodeScanner(applyProduct)}
          />
          <Button
            label={product.barcode ? 'Change product' : 'Find product'}
            icon="magnify"
            variant="secondary"
            grow
            onPress={() => openProductSearch(name, applyProduct)}
          />
          {product.barcode ? (
            <Button
              label="Remove product"
              icon="close"
              variant="secondary"
              grow
              onPress={() => setProduct(NO_PRODUCT)}
            />
          ) : null}
        </View>
        {product.imageUrl ? <OffCredit label="Photo: Open Food Facts (CC BY-SA)" /> : null}
      </Field>

      <Field label="Stored in">
        <Controller
          control={control}
          name="storage"
          render={({ field }) => (
            <Segments
              label="Stored in"
              options={STORAGE_OPTIONS}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </Field>

      <View style={styles.group}>
        <Controller
          control={control}
          name="expiresOn"
          render={({ field }) => (
            <DateField
              label="Use by"
              value={dateSet ? field.value : null}
              minimumDate={purchasedOn}
              onChange={(value) => {
                field.onChange(value);
                setValue('expirySource', 'manual');
                markDateSet();
              }}
            />
          )}
        />
        {dateMissing && !dateSet ? (
          <FieldError>Choose a use-by date, or pick a USDA match under the name.</FieldError>
        ) : null}
        {formState.errors.expiresOn?.message ? (
          <FieldError>{formState.errors.expiresOn.message}</FieldError>
        ) : null}
        {suggestion ? (
          <AppText variant="detail" color="textSecondary">
            {suggestion.label}
            {suggestion.kind === 'date' && expirySource === 'manual'
              ? '. You changed the date.'
              : ''}
          </AppText>
        ) : null}
        <Controller
          control={control}
          name="purchasedOn"
          render={({ field }) => (
            <DateField label="Bought on" value={field.value} onChange={field.onChange} />
          )}
        />
        <Controller
          control={control}
          name="quantity"
          render={({ field }) => (
            <FieldRow label="Quantity">
              <Stepper value={field.value} onChange={field.onChange} />
            </FieldRow>
          )}
        />
      </View>

      {footer}
    </SheetScreen>
  );
}

function Suggestions({
  loading,
  results,
  onChoose,
}: {
  loading: boolean;
  results: ShelfLife[];
  onChoose: (entry: ShelfLife) => void;
}) {
  const theme = useTheme();
  if (results.length === 0) {
    return loading ? (
      <ActivityIndicator color={theme.text} style={styles.spinner} />
    ) : (
      <AppText variant="detail" color="textSecondary">
        No USDA match. You can still pick an expiry date yourself.
      </AppText>
    );
  }
  return (
    <View>
      <AppText variant="detailStrong" color="textSecondary">
        USDA FoodKeeper matches
      </AppText>
      {results.map((entry) => {
        const hint = suggestExpiry(entry, '2000-01-01');
        return (
          <Row
            key={entry.id}
            title={shelfLifeDisplayName(entry)}
            detail={
              hint.kind === 'date' ? hint.label.replace(' (USDA FoodKeeper)', '') : hint.label
            }
            onPress={() => onChoose(entry)}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  door: {
    gap: Space.l,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.l,
  },
  summaryText: {
    flex: 1,
    gap: 2,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
  group: {
    gap: Space.m,
  },
  spinner: {
    alignSelf: 'flex-start',
  },
});
