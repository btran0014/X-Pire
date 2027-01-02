import type { IsoDate } from '@/lib/dates';
import { callFunction } from '@/lib/functions';
import { supabase } from '@/lib/supabase';

import { NO_PREFERENCES, type ChatMessage, type Conversation, type Preferences } from './types';

/** Older messages stay saved, but a chat opens with the latest ones only. */
const MAX_MESSAGES = 100;
const MAX_CONVERSATIONS = 100;

export type Question = {
  /** Null starts a new chat. */
  conversationId: string | null;
  message: string;
  today: IsoDate;
  /** Sending the same id again returns the saved answer instead of asking twice. */
  requestId: string;
};

export type Answer = { conversationId: string; reply: string };

export function askAssistant(question: Question): Promise<Answer> {
  return callFunction<Answer>(
    'kitchen-assistant',
    question,
    "I couldn't answer that. Try again in a minute.",
  );
}

/** The latest messages of a chat, oldest first. Empty if it was deleted. */
export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('request_id, role, content')
    .eq('conversation_id', conversationId)
    .order('seq', { ascending: false })
    .limit(MAX_MESSAGES);
  if (error) throw error;
  return data.reverse().map((row) => ({
    requestId: row.request_id,
    role: row.role === 'user' ? 'user' : 'assistant',
    content: row.content,
  }));
}

export async function fetchConversations(): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from('chat_conversations')
    .select('id, title, updated_at')
    .order('updated_at', { ascending: false })
    .limit(MAX_CONVERSATIONS);
  if (error) throw error;
  return data;
}

/** Deletes a chat and its messages. */
export async function deleteConversation(id: string): Promise<void> {
  const { error } = await supabase.from('chat_conversations').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchPreferences(): Promise<Preferences> {
  const { data, error } = await supabase
    .from('kitchen_preferences')
    .select('allergies, diet, dislikes, servings')
    .maybeSingle();
  if (error) throw error;
  return data ?? NO_PREFERENCES;
}

export async function savePreferences(userId: string, preferences: Preferences): Promise<void> {
  const { error } = await supabase
    .from('kitchen_preferences')
    .upsert({ user_id: userId, ...preferences });
  if (error) throw error;
}
