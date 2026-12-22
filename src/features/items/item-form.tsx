import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { DateField } from '@/components/date-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ItemAvatar } from '@/components/item-avatar';
import { OffCredit } from '@/components/off-credit';
import { ShelfTag } from '@/components/shelf-tag';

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
  /** Extra actions under the save button (edit screen: used up, thrown out, delete). */
  footer?: ReactNode;
  /** New items: no use-by date until the user picks one or a USDA match supplies it. */
  askForDate?: boolean;
};

type Picked = Pick<ShelfLife, 'source_id' | 'name' | 'subtitle'>;

const STORAGE_ICONS = {
  fridge: 'fridge-variant-outline',
  freezer: 'snowflake',
  pantry: 'cupboard-outline',
} as const;

export function ItemForm({
  initialValues,
  initialProduct = NO_PRODUCT,
  submitLabel,
  submitting,
  errorMessage,
  onSubmit,
  footer,
  askForDate = false,
}: ItemFormProps) {
  const theme = useTheme();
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

  const fieldStyle = [
    styles.input,
    { backgroundColor: theme.backgroundElement, borderColor: theme.line, color: theme.text },
  ];

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ThemedView style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          // iOS: keep content below the navigation header instead of under it.
          contentInsetAdjustmentBehavior="automatic">
          {/* Product */}
          <View
            style={[
              styles.label,
              { backgroundColor: theme.backgroundElement, borderColor: theme.line },
            ]}>
            <View style={styles.labelTop}>
              <ItemAvatar
                name={name}
                imageUrl={product.imageUrl}
                emoji={product.imageUrl ? null : product.emoji}
                size={72}
                style={styles.labelPhoto}
              />
              <View style={styles.labelText}>
                <ThemedText type="default" style={styles.labelName} numberOfLines={2}>
                  {name.trim() || 'New item'}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                  {product.barcode
                    ? [product.brand, `Barcode ${product.barcode}`].filter(Boolean).join(' · ')
                    : 'Add the exact product for its photo'}
                </ThemedText>
              </View>
              <ShelfTag
                expiresOn={dateSet ? expiresOn || null : null}
                notchColor={theme.backgroundElement}
              />
            </View>
            <View style={[styles.chips, styles.labelActions, { borderTopColor: theme.line }]}>
              <Chip
                label="Scan barcode"
                icon="barcode-scan"
                selected={false}
                onPress={() => openBarcodeScanner(applyProduct)}
              />
              <Chip
                label={product.barcode ? 'Change' : 'Find product'}
                icon="magnify"
                selected={false}
                onPress={() => openProductSearch(name, applyProduct)}
              />
              {product.barcode ? (
                <Chip
                  label="Remove"
                  icon="close"
                  selected={false}
                  onPress={() => setProduct(NO_PRODUCT)}
                />
              ) : null}
            </View>
          </View>
          {product.imageUrl ? <OffCredit label="Photo: Open Food Facts (CC BY-SA)" /> : null}

          {/* Name + suggestions */}
          <View style={styles.field}>
            <ThemedText type="smallBold">Name</ThemedText>
            <Controller
              control={control}
              name="name"
              render={({ field }) => (
                <TextInput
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
                  placeholder="e.g. Milk, chicken breast, spinach"
                  placeholderTextColor={theme.textSecondary}
                  autoCapitalize="sentences"
                  autoCorrect={false}
                  returnKeyType="done"
                  maxLength={100}
                  accessibilityLabel="Item name"
                  style={fieldStyle}
                />
              )}
            />
            {formState.errors.name ? (
              <ThemedText type="small" themeColor="danger">
                {formState.errors.name.message}
              </ThemedText>
            ) : null}
            {showSuggestions && suggestionQuery.trim().length >= 2 ? (
              <Suggestions
                loading={search.isFetching}
                results={search.data ?? []}
                onChoose={choose}
              />
            ) : null}
          </View>

          {/* Storage */}
          <View style={styles.field}>
            <ThemedText type="smallBold">Stored in</ThemedText>
            <Controller
              control={control}
              name="storage"
              render={({ field }) => (
                <View style={styles.chips}>
                  {STORAGE_LOCATIONS.map((loc) => (
                    <Chip
                      key={loc}
                      label={STORAGE_LABELS[loc]}
                      icon={STORAGE_ICONS[loc]}
                      selected={field.value === loc}
                      onPress={() => field.onChange(loc)}
                    />
                  ))}
                </View>
              )}
            />
          </View>

          {/* Quantity */}
          <Controller
            control={control}
            name="quantity"
            render={({ field }) => (
              <View style={styles.row}>
                <ThemedText type="smallBold">Quantity</ThemedText>
                <View style={styles.stepper}>
                  <Chip
                    label=""
                    icon="minus"
                    accessibilityLabel="One fewer"
                    selected={false}
                    onPress={() => field.onChange(Math.max(1, field.value - 1))}
                  />
                  <ThemedText type="title" style={styles.quantity}>
                    {field.value}
                  </ThemedText>
                  <Chip
                    label=""
                    icon="plus"
                    accessibilityLabel="One more"
                    selected={false}
                    onPress={() => field.onChange(Math.min(999, field.value + 1))}
                  />
                </View>
              </View>
            )}
          />

          {/* Dates */}
          <Controller
            control={control}
            name="purchasedOn"
            render={({ field }) => (
              <DateField label="Bought on" value={field.value} onChange={field.onChange} />
            )}
          />
          <View style={styles.field}>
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
              <ThemedText type="small" themeColor="danger">
                Choose a use-by date, or pick a USDA match under the name.
              </ThemedText>
            ) : null}
            {formState.errors.expiresOn ? (
              <ThemedText type="small" themeColor="danger">
                {formState.errors.expiresOn.message}
              </ThemedText>
            ) : null}
            {suggestion ? (
              <ThemedText type="small" themeColor="textSecondary">
                {suggestion.label}
                {suggestion.kind === 'date' && expirySource === 'manual'
                  ? ' · you changed the date'
                  : ''}
              </ThemedText>
            ) : null}
          </View>

          {errorMessage ? <ThemedText themeColor="danger">{errorMessage}</ThemedText> : null}

          <Button
            label={submitLabel}
            loading={submitting}
            onPress={() => {
              if (!dateSet) setDateMissing(true);
              // Validate everything in one tap, but only save once the date is real.
              void handleSubmit((values) => {
                if (!dateSet) return;
                // A USDA match without a date ("see the package") didn't supply this one.
                const notFromUsda =
                  values.expirySource === 'foodkeeper' && picked && !suggestedDate;
                onSubmit(notFromUsda ? { ...values, expirySource: 'manual' } : values, product);
              })();
            }}
          />
          {footer}
        </ScrollView>
      </ThemedView>
    </KeyboardAvoidingView>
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
      <ActivityIndicator color={theme.tint} style={styles.suggestionSpinner} />
    ) : (
      <ThemedText type="small" themeColor="textSecondary">
        No USDA match. You can still pick an expiry date yourself.
      </ThemedText>
    );
  }
  return (
    <View
      style={[
        styles.suggestions,
        { backgroundColor: theme.backgroundElement, borderColor: theme.line },
      ]}>
      <ThemedText type="label" themeColor="textSecondary" style={styles.suggestionsTitle}>
        USDA FoodKeeper matches
      </ThemedText>
      {results.map((entry) => {
        const hint = suggestExpiry(entry, '2000-01-01');
        return (
          <Pressable
            key={entry.id}
            accessibilityRole="button"
            onPress={() => onChoose(entry)}
            style={({ pressed }) => [
              styles.suggestion,
              { backgroundColor: pressed ? theme.backgroundSelected : 'transparent' },
            ]}>
            <ThemedText type="smallBold">{shelfLifeDisplayName(entry)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
              {hint.kind === 'date' ? hint.label.replace(' (USDA FoodKeeper)', '') : hint.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: Spacing.four,
    padding: Spacing.four,
    paddingBottom: Spacing.six,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  field: {
    gap: Spacing.two,
  },
  input: {
    minHeight: 52,
    borderRadius: Radius.tag,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.three,
    fontSize: 17,
    fontWeight: '600',
  },
  label: {
    borderRadius: Radius.label,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  labelTop: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 84,
  },
  labelPhoto: {
    height: 'auto',
    alignSelf: 'stretch',
    borderRadius: 0,
  },
  labelText: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
    padding: Spacing.three,
  },
  labelName: {
    fontWeight: '700',
  },
  labelActions: {
    padding: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  quantity: {
    minWidth: 32,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  suggestions: {
    borderRadius: Radius.label,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.two,
  },
  suggestionsTitle: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
  },
  suggestion: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    gap: 2,
  },
  suggestionSpinner: {
    alignSelf: 'flex-start',
  },
});
