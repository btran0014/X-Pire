import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/providers/auth-provider';

import {
  deleteConversation,
  fetchConversations,
  fetchMessages,
  fetchPreferences,
  savePreferences,
} from './api';
import type { Conversation, Preferences } from './types';

export const assistantKeys = {
  conversations: ['assistant', 'conversations'] as const,
  messages: (id: string) => ['assistant', 'messages', id] as const,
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
