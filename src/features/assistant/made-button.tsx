import { useState } from 'react';

import { Button } from '@/components/button';
import { Notice } from '@/components/message';
import type { Item } from '@/features/items/types';
import { describeError } from '@/lib/errors';

import { useMadeRecipe } from './hooks';
import { MadeSheet } from './made-sheet';

/** "I made this": asks what was finished if the recipe used food from the kitchen. */
export function MadeButton({
  recipeId,
  food,
  variant,
  onMade,
}: {
  recipeId: string;
  food: Item[];
  variant?: 'primary' | 'secondary';
  onMade?: () => void;
}) {
  const made = useMadeRecipe();
  // Kept as it was: the food leaves the list while the sheet is open.
  const [asking, setAsking] = useState<Item[] | null>(null);
  return (
    <>
      {made.isError ? (
        <Notice tone="danger">
          {describeError(made.error, "That wasn't saved. Please try again.")}
        </Notice>
      ) : null}
      <Button
        label="I made this"
        icon="check"
        variant={variant}
        grow
        loading={made.isPending}
        onPress={() =>
          food.length > 0
            ? setAsking(food)
            : made.mutate({ id: recipeId, usedUp: [] }, { onSuccess: onMade })
        }
      />
      {asking ? (
        <MadeSheet
          recipeId={recipeId}
          food={asking}
          onClose={() => setAsking(null)}
          onMade={onMade}
        />
      ) : null}
    </>
  );
}
