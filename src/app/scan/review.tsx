import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { KeyboardArea } from '@/components/keyboard-area';
import { Message, Notice } from '@/components/message';
import { OffCredit } from '@/components/off-credit';
import { BottomBar, DoorArea, DoorBackdrop, SheetRow, SheetTop } from '@/components/screen';
import { AppText } from '@/components/text';
import { Gutter, Space } from '@/constants/theme';
import { useAddItems } from '@/features/items/hooks';
import type { ScanResult } from '@/features/scan/api';
import { rowsToItems, scanKey, toReviewRows, type ReviewRow } from '@/features/scan/review';
import { ReviewLine } from '@/features/scan/review-line';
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
  // Lines showing all their controls. Kept here, not in the line: the list unmounts lines that
  // scroll away. Lines without a date start open, because they need one before they can be saved.
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set(initialRows.filter((r) => r.include && !r.expiresOn).map((r) => r.key)),
  );
  const add = useAddItems();
  const theme = useTheme();

  if (!result) {
    return (
      <Message title="This scan is gone" body="It is no longer available. Scan the receipt again.">
        <Button label="Back to scan" onPress={() => router.replace('/scan')} />
      </Message>
    );
  }

  const toggleOpen = (key: string) =>
    setOpen((old) => {
      const next = new Set(old);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const update = (key: string, changes: Partial<ReviewRow>) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)));
    setErrors(({ [key]: _removed, ...rest }) => rest);
  };

  const included = rows.filter((r) => r.include).length;

  const save = () => {
    const { items, errors: rowErrors } = rowsToItems(rows, result.purchasedOn, result.receiptId);
    setErrors(rowErrors);
    setOpen((old) => new Set([...old, ...Object.keys(rowErrors)]));
    if (Object.keys(rowErrors).length > 0 || items.length === 0) return;
    add.mutate(items, {
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: scanKey(result.receiptId) });
        router.dismissTo('/');
      },
    });
  };

  return (
    <DoorBackdrop>
      <KeyboardArea>
        <FlatList
          testID="review-list"
          style={styles.flex}
          data={rows}
          extraData={open}
          keyExtractor={(row) => row.key}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <>
              <DoorArea>
                <View style={styles.door}>
                  <AppText variant="heading" color="onDoor" accessibilityRole="header">
                    {rows.length} line{rows.length === 1 ? '' : 's'} found
                  </AppText>
                  <AppText color="onDoor">
                    Check the names and dates. Untick anything that isn’t food you keep.
                  </AppText>
                  {findingPhotos ? (
                    <AppText variant="detail" color="onDoor" accessibilityLiveRegion="polite">
                      Finding product photos…
                    </AppText>
                  ) : null}
                </View>
              </DoorArea>
              <SheetTop />
            </>
          }
          renderItem={({ item: row }) => (
            <SheetRow>
              <ReviewLine
                row={row}
                purchasedOn={result.purchasedOn}
                error={errors[row.key]}
                open={open.has(row.key)}
                onToggleOpen={() => toggleOpen(row.key)}
                onChange={(changes) => {
                  update(row.key, changes);
                  // Ticking a line that still needs a date shows where to set it.
                  if (changes.include && !row.expiresOn && !open.has(row.key)) toggleOpen(row.key);
                }}
              />
            </SheetRow>
          )}
          contentContainerStyle={styles.list}
          // The sheet reaches the bottom of the screen even when the list is short.
          ListFooterComponentStyle={[styles.listEnd, { backgroundColor: theme.sheet }]}
          ListFooterComponent={
            <SheetRow>{rows.some((r) => r.imageUrl) ? <OffCredit /> : null}</SheetRow>
          }
        />
        <BottomBar>
          {add.isError ? (
            <Notice tone="danger">
              {describeError(add.error, `Couldn't save: ${add.error.message}`)}
            </Notice>
          ) : null}
          {Object.keys(errors).length > 0 ? (
            <Notice tone="danger">Fix the highlighted items first.</Notice>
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
        </BottomBar>
      </KeyboardArea>
    </DoorBackdrop>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  door: {
    gap: Space.xs,
    paddingHorizontal: Gutter,
    paddingTop: Space.s,
  },
  list: {
    flexGrow: 1,
  },
  listEnd: {
    flexGrow: 1,
    minHeight: Space.xxl,
    paddingTop: Space.s,
  },
});
