import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { Notice } from '@/components/message';
import { AppText } from '@/components/text';
import { TickMark } from '@/components/tick-mark';
import { Size, Space } from '@/constants/theme';
import { describeError } from '@/lib/errors';

import type { Item } from '../items/types';
import { useMadeRecipe } from './hooks';

/** After cooking: which food is finished? Nothing is ticked for them, as some is often left. */
export function MadeSheet({
  recipeId,
  food,
  onClose,
  onMade,
}: {
  recipeId: string;
  /** What the recipe used from the kitchen, as it was when this opened. */
  food: readonly Item[];
  onClose: () => void;
  onMade?: () => void;
}) {
  const made = useMadeRecipe();
  const [usedUp, setUsedUp] = useState<readonly string[]>([]);
  const toggle = (id: string) =>
    setUsedUp((old) => (old.includes(id) ? old.filter((i) => i !== id) : [...old, id]));

  return (
    <BottomSheet
      open
      onClose={onClose}
      header={
        <AppText variant="heading" accessibilityRole="header">
          What did you finish?
        </AppText>
      }>
      <AppText>Tick what is all gone, and it leaves your kitchen as used up.</AppText>
      <View>
        {food.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="checkbox"
            accessibilityLabel={item.name}
            accessibilityState={{ checked: usedUp.includes(item.id) }}
            onPress={() => toggle(item.id)}
            style={({ pressed }) => [styles.line, { opacity: pressed ? 0.6 : 1 }]}>
            <TickMark ticked={usedUp.includes(item.id)} />
            <AppText style={styles.name}>
              {item.quantity > 1 ? `${item.name} (all ${item.quantity})` : item.name}
            </AppText>
          </Pressable>
        ))}
      </View>
      {made.isError ? (
        <Notice tone="danger">
          {describeError(made.error, "That wasn't saved. Please try again.")}
        </Notice>
      ) : null}
      <Button
        label={usedUp.length > 0 ? 'Save' : 'Some of everything is left'}
        loading={made.isPending}
        onPress={() =>
          made.mutate(
            { id: recipeId, usedUp },
            {
              onSuccess: () => {
                onClose();
                onMade?.();
              },
            },
          )
        }
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  line: {
    minHeight: Size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.m,
  },
  name: {
    flex: 1,
  },
});
