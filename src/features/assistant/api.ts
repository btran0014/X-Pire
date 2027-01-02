import type { IsoDate } from '@/lib/dates';
import { callFunction } from '@/lib/functions';
import { supabase } from '@/lib/supabase';

import { toDecision, toProposal, type Choice, type Decision, type Proposal } from './change';
import { toSavedRecipes, type SavedRecipe } from './recipe';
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

export type Answer = {
  conversationId: string;
  reply: string;
  recipes: SavedRecipe[];
  proposal: Proposal | null;
};

/** Besides text. The assistant only answers with what this version of the app can show. */
const CAN_SHOW = ['recipes', 'changes'];

/** What the function returns. Everything but text may be missing from an older version of it. */
type RawAnswer = {
  conversationId: string;
  reply: string;
  recipes?: RecipeRow[];
  messageId?: string;
  actions?: unknown;
  actionsApplied?: unknown;
};

type RecipeRow = { id: string; recipe: unknown; cooked_at: string | null };

export async function askAssistant(question: Question): Promise<Answer> {
  const answer = await callFunction<RawAnswer>(
    'kitchen-assistant',
    { ...question, canShow: CAN_SHOW },
    "I couldn't answer that. Try again in a minute.",
  );
  const { conversationId, reply, recipes = [], messageId, actions, actionsApplied } = answer;
  return {
    conversationId,
    reply,
    recipes: toSavedRecipes(recipes),
    proposal: messageId ? toProposal({ messageId, actions, actionsApplied }) : null,
  };
}

/** The latest messages of a chat, oldest first. Empty if it was deleted. */
export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select(
      'id, request_id, role, content, actions, actions_applied, recipes(id, recipe, cooked_at)',
    )
    .eq('conversation_id', conversationId)
    .order('position', { referencedTable: 'recipes' })
    .order('seq', { ascending: false })
    .limit(MAX_MESSAGES);
  if (error) throw error;
  return data.reverse().map((row) => ({
    requestId: row.request_id,
    role: row.role === 'user' ? 'user' : 'assistant',
    content: row.content,
    recipes: toSavedRecipes(row.recipes),
    proposal: toProposal({
      messageId: row.id,
      actions: row.actions,
      actionsApplied: row.actions_applied,
    }),
  }));
}

/**
 * Carries out the chosen changes of a saved proposal, or none. Safe to send again: what was decided
 * first is kept and returned.
 */
export async function decideChanges(
  messageId: string,
  chosen: readonly Choice[],
): Promise<Decision> {
  const { data, error } = await supabase.rpc('apply_chat_actions', {
    p_message_id: messageId,
    p_chosen: [...chosen],
  });
  if (error) throw error;
  const decision = toDecision(data);
  if (!decision) throw new Error('This chat was deleted.');
  return decision;
}

/** Null if its chat was deleted, or if it needs a newer version of the app. */
export async function fetchRecipe(id: string): Promise<SavedRecipe | null> {
  const { data, error } = await supabase
    .from('recipes')
    .select('id, recipe, cooked_at')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return (data && toSavedRecipes([data])[0]) ?? null;
}

export async function markCooked(id: string, cookedAt: string): Promise<void> {
  const { error } = await supabase.from('recipes').update({ cooked_at: cookedAt }).eq('id', id);
  if (error) throw error;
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
