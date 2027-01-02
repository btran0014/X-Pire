import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { Button } from '@/components/button';
import { Message } from '@/components/message';
import { describeError } from '@/lib/errors';

import { useRecipe } from './hooks';
import type { SavedRecipe } from './recipe';

const close = () => (router.canGoBack() ? router.back() : router.replace('/assistant'));

/** Loads a recipe for a screen, and says what happened if there isn't one. */
export function WithRecipe({
  id,
  children,
}: {
  id: string;
  children: (saved: SavedRecipe) => ReactNode;
}) {
  const saved = useRecipe(id);
  if (saved.isPending) return <Message busyLabel="Loading recipe" />;
  if (saved.data) return children(saved.data);
  return saved.isError ? (
    <Message
      title="Couldn't load this recipe"
      body={describeError(saved.error, 'Try again in a minute.')}>
      <Button label="Try again" onPress={() => void saved.refetch()} />
    </Message>
  ) : (
    <Message title="This recipe is gone" body="Recipes are deleted together with their chat.">
      <Button label="Go back" onPress={close} />
    </Message>
  );
}
