import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';

import { useToday } from '@/hooks/use-today';
import { FunctionError } from '@/lib/functions';
import { uuid } from '@/lib/uuid';

import { askAssistant } from './api';
import { assistantKeys, useMessages } from './hooks';
import { toTurns } from './logic';
import type { ChatMessage } from './types';

/** A question that has no saved answer yet. */
type Asked = {
  requestId: string;
  text: string;
  /** The chat it was asked in; null for a new one. */
  chat: string | null;
  error: FunctionError | null;
};

/**
 * The open chat and the question being answered. Which chat is open lives in the route
 * (`/assistant?chat=<id>`), so "Past chats" can open one. A deleted chat has no messages, and
 * counts as a new one.
 */
export function useChat() {
  const { chat } = useLocalSearchParams<{ chat?: string }>();
  const queryClient = useQueryClient();
  const today = useToday();
  const messages = useMessages(chat || null);
  const isNew = !chat || messages.data?.length === 0;
  const conversationId = isNew ? null : chat;

  const [asked, setAsked] = useState<Asked | null>(null);
  /** The answer that came in while this chat was open, for screen readers. */
  const [arrived, setArrived] = useState<string | null>(null);
  // The question on screen. An answer to an older one is saved, but doesn't switch chats.
  const current = useRef<string | null>(null);

  const send = async (question: Omit<Asked, 'error'>) => {
    const { requestId, text } = question;
    current.current = requestId;
    setAsked({ ...question, error: null });
    setArrived(null);
    try {
      const answer = await askAssistant({
        conversationId: question.chat,
        message: text,
        today,
        requestId,
      });
      queryClient.setQueryData<ChatMessage[]>(
        assistantKeys.messages(answer.conversationId),
        (old) => [
          ...(old ?? []),
          { requestId, role: 'user', content: text, recipes: [], proposal: null },
          {
            requestId,
            role: 'assistant',
            content: answer.reply,
            recipes: answer.recipes,
            proposal: answer.proposal,
          },
        ],
      );
      void queryClient.invalidateQueries({ queryKey: assistantKeys.conversations });
      if (current.current !== requestId) return;
      current.current = null;
      setAsked(null);
      setArrived(answer.reply);
      if (question.chat === null) router.setParams({ chat: answer.conversationId });
    } catch (error) {
      if (current.current !== requestId) return;
      const shown =
        error instanceof FunctionError
          ? error
          : new FunctionError('Something went wrong. Try asking again.', 'unknown');
      setAsked({ ...question, error: shown });
    }
  };

  const startNew = () => {
    current.current = null;
    setAsked(null);
    setArrived(null);
    router.setParams({ chat: '' });
  };

  const open = asked?.chat === conversationId ? asked : null;
  return {
    isNew: isNew && !open,
    messages,
    turns: toTurns(messages.data ?? []),
    /** The unanswered question of the open chat, if any. */
    asked: open,
    arrived,
    waiting: open !== null && open.error === null,
    ask: (text: string) => void send({ requestId: uuid(), text, chat: conversationId }),
    /** Same id, so an answer that was saved but never arrived is returned, not asked for again. */
    retry: () => open && void send(open),
    askInNewChat: () => {
      if (!open) return;
      router.setParams({ chat: '' });
      void send({ ...open, chat: null });
    },
    startNew,
  };
}
