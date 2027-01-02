import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { itemKeys, useUpdateItems } from '@/features/items/hooks';
import { useUserId } from '@/providers/auth-provider';

import {
  decideChanges,
  deleteConversation,
  fetchConversations,
  fetchMessages,
  fetchPreferences,
  fetchRecipe,
  markCooked,
  savePreferences,
} from './api';
import type { Choice } from './change';
import type { ChatMessage, Conversation, Preferences } from './types';

export const assistantKeys = {
  conversations: ['assistant', 'conversations'] as const,
  messages: (id: string) => ['assistant', 'messages', id] as const,
  recipe: (id: string) => ['assistant', 'recipe', id] as const,
  preferences: ['assistant', 'preferences'] as const,
};

export function useConversations() {
  return useQuery({ queryKey: assistantKeys.conversations, queryFn: fetchConversations });
}

export function useMessages(conversationId: string | null) {
  return useQuery({
    queryKey: assistantKeys.messages(conversationId ?? 'new'),
    queryFn: () => fetchMessages(conversationId!),
    enabled: conversationId !== null,
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteConversation(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<Conversation[]>(assistantKeys.conversations, (old) =>
        old?.filter((c) => c.id !== id),
      );
      // The chat may still be open behind the list: empty means deleted.
      queryClient.setQueryData(assistantKeys.messages(id), []);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: assistantKeys.conversations }),
  });
}

export function useRecipe(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: assistantKeys.recipe(id),
    queryFn: () => fetchRecipe(id),
    // Show the copy from the open chat instantly while the fresh one loads.
    placeholderData: () =>
      queryClient
        .getQueriesData<ChatMessage[]>({ queryKey: ['assistant', 'messages'] })
        .flatMap(([, messages]) => messages ?? [])
        .flatMap((message) => message.recipes)
        .find((recipe) => recipe.id === id),
  });
}

/** "I made this": marks the food that was finished as used up, and the recipe as cooked. */
export function useMadeRecipe() {
  const queryClient = useQueryClient();
  const updateFood = useUpdateItems();
  return useMutation({
    mutationFn: async ({ id, usedUp }: { id: string; usedUp: readonly string[] }) => {
      // Food first: that is what the kitchen list needs.
      if (usedUp.length > 0) {
        await updateFood.mutateAsync({ ids: usedUp, changes: { status: 'consumed' } });
      }
      await markCooked(id, new Date().toISOString());
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['assistant'] }),
  });
}

/** Confirms the chosen changes of an answer, or none of them. */
export function useDecideChanges(messageId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (chosen: readonly Choice[]) => decideChanges(messageId, chosen),
    onSuccess: (decision) =>
      queryClient.setQueriesData<ChatMessage[]>({ queryKey: ['assistant', 'messages'] }, (old) =>
        old?.map((message) =>
          message.proposal?.messageId === messageId
            ? { ...message, proposal: { ...message.proposal, decision } }
            : message,
        ),
      ),
    // After an error too: the changes may have been made and only the reply lost.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: itemKeys.active }),
        queryClient.invalidateQueries({ queryKey: ['items', 'detail'] }),
      ]),
  });
}

export function usePreferences() {
  return useQuery({ queryKey: assistantKeys.preferences, queryFn: fetchPreferences });
}

/**
 * Saves each change as it is made: an allergy must never be lost by leaving without pressing
 * Save. If it can't be saved, the screen goes back to what the server has.
 */
export function useChangePreferences() {
  const queryClient = useQueryClient();
  const userId = useUserId();
  const save = useMutation({
    // One at a time and in order, so the last change is also the last one saved.
    scope: { id: 'kitchen-preferences' },
    mutationFn: (preferences: Preferences) => savePreferences(userId, preferences),
    onError: () => queryClient.invalidateQueries({ queryKey: assistantKeys.preferences }),
  });
  return {
    error: save.error,
    /** Builds on the newest state, not on what was last drawn: quick taps must all count. */
    change: (update: (old: Preferences) => Partial<Preferences>) => {
      const old = queryClient.getQueryData<Preferences>(assistantKeys.preferences);
      if (!old) return;
      const next = { ...old, ...update(old) };
      void queryClient.cancelQueries({ queryKey: assistantKeys.preferences });
      queryClient.setQueryData(assistantKeys.preferences, next);
      save.mutate(next);
    },
  };
}
