import type { Tables } from '@/types/database';

import type { Proposal } from './change';
import type { SavedRecipe } from './recipe';

/** What the kitchen assistant is called everywhere in the app. Its prompt has the name too. */
export const ASSISTANT_NAME = 'Julienne';

/** Same as MAX_MESSAGE_CHARS in supabase/functions/kitchen-assistant/logic.ts. */
export const MAX_QUESTION_CHARS = 1000;

export type Conversation = Pick<Tables<'chat_conversations'>, 'id' | 'title' | 'updated_at'>;

export type ChatMessage = {
  /** The app's id for the question. A question and its answer share it. */
  requestId: string;
  role: 'user' | 'assistant';
  content: string;
  recipes: SavedRecipe[];
  /** Changes to the kitchen to confirm. */
  proposal: Proposal | null;
};

/** A question with its answer, which is how the chat is shown. */
export type Turn = {
  requestId: string;
  question: string;
  answer: string | null;
  recipes: SavedRecipe[];
  proposal: Proposal | null;
};

export type Preferences = Pick<
  Tables<'kitchen_preferences'>,
  'allergies' | 'diet' | 'dislikes' | 'servings'
>;

export const NO_PREFERENCES: Preferences = { allergies: [], diet: [], dislikes: [], servings: 2 };
