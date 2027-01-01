import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Message } from '@/components/message';
import { Space } from '@/constants/theme';
import { formToItem, itemToForm, itemToProduct } from '@/features/items/form-schema';
import { useDeleteItem, useItem, useUpdateItem } from '@/features/items/hooks';
import { ItemForm } from '@/features/items/item-form';
import type { ItemStatus } from '@/features/items/types';
import { confirm } from '@/lib/confirm';
import { describeError } from '@/lib/errors';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function EditItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = useItem(id);
  const update = useUpdateItem();
  const remove = useDeleteItem();

  if (item.isPending) return <Message busyLabel="Loading item" />;
  if (!item.data) {
    return (
      <Message title={item.isError ? "Couldn't load this item." : 'This item no longer exists.'}>
        <Button label="Back to kitchen" onPress={close} />
      </Message>
    );
  }

  const current = item.data;
  const setStatus = (status: ItemStatus) =>
    update.mutate({ id: current.id, changes: { status } }, { onSuccess: close });

  const onDelete = async () => {
    const ok = await confirm(
      'Delete item?',
      `"${current.name}" will be removed permanently. To keep it in your history, use "Used it up" or "Threw out" instead.`,
      'Delete',
    );
    if (ok) remove.mutate(current.id, { onSuccess: close });
  };

  const busy = update.isPending || remove.isPending;
  const error = update.error ?? remove.error;

  return (
    <ItemForm
      key={current.id}
      initialValues={itemToForm(current)}
      initialProduct={itemToProduct(current)}
      submitLabel="Save changes"
      submitting={update.isPending}
      errorMessage={error ? describeError(error, `Couldn't save: ${error.message}`) : null}
      onSubmit={(values, product) =>
        update.mutate(
          { id: current.id, changes: formToItem(values, product) },
          { onSuccess: close },
        )
      }
      doorActions={
        <View style={styles.row}>
          <Button
            label="Used it up"
            icon="check"
            grow
            disabled={busy}
            onPress={() => setStatus('consumed')}
          />
          <Button
            label="Threw out"
            icon="trash-can-outline"
            variant="secondary"
            grow
            disabled={busy}
            onPress={() => setStatus('discarded')}
          />
        </View>
      }
      footer={
        <Button label="Delete" variant="danger" disabled={busy} onPress={() => void onDelete()} />
      }
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
});
