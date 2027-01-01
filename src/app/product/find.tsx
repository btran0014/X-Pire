import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Dish } from '@/components/dish';
import { Field, Input } from '@/components/field';
import { Notice } from '@/components/message';
import { OffCredit } from '@/components/off-credit';
import { Row } from '@/components/row';
import { SheetScreen } from '@/components/screen';
import { Space } from '@/constants/theme';
import {
  ProductLookupError,
  productItemName,
  searchProducts,
  type Product,
} from '@/features/products/openfoodfacts';
import { openBarcodeScanner, resolvePick } from '@/features/products/picker';

/** Search Open Food Facts by name. Searches run only when the user taps Search (rate limits). */
export default function FindProductScreen() {
  const { pickId, q } = useLocalSearchParams<{ pickId?: string; q?: string }>();
  const [query, setQuery] = useState(q ?? '');
  const search = useMutation({ mutationFn: (text: string) => searchProducts(text) });

  // Run the prefilled search once when the screen opens.
  useEffect(() => {
    if (q && q.trim().length >= 2) search.mutate(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (product: Product) => {
    resolvePick(pickId, product);
    router.back();
  };

  const submit = () => {
    if (query.trim().length >= 2 && !search.isPending) search.mutate(query);
  };

  return (
    <SheetScreen>
      <View style={styles.search}>
        <Field label="Product name and brand">
          <Input
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={submit}
            returnKeyType="search"
            placeholder="Chobani Greek yogurt"
            autoCorrect={false}
            accessibilityLabel="Search products"
          />
        </Field>
        <View style={styles.actions}>
          <Button label="Search" icon="magnify" grow onPress={submit} loading={search.isPending} />
          <Button
            label="Scan barcode"
            icon="barcode-scan"
            variant="secondary"
            grow
            onPress={() => {
              router.back();
              if (pickId) openBarcodeScanner((product) => resolvePick(pickId, product));
            }}
          />
        </View>
        {search.isError ? (
          <Notice tone="danger">
            {search.error instanceof ProductLookupError
              ? search.error.message
              : 'Search failed. Check your connection.'}
          </Notice>
        ) : null}
        {search.isSuccess && search.data.length === 0 ? (
          <Notice>No matches. Try fewer words, or scan the barcode.</Notice>
        ) : null}
        {search.isPending ? <Notice tone="busy">Searching Open Food Facts…</Notice> : null}
      </View>

      {search.data?.length ? (
        <View>
          {search.data.map((product) => (
            <Row
              key={product.barcode}
              title={productItemName(product)}
              detail={[product.size, product.barcode].filter(Boolean).join(' · ')}
              leading={<Dish name={product.name} imageUrl={product.imageUrl} size={60} />}
              onPress={() => choose(product)}
            />
          ))}
          <OffCredit />
        </View>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  search: {
    gap: Space.m,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
});
