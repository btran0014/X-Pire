// kitchen-assistant: answers a question about the user's own food with Gemini and saves the
// conversation. Called by the app via supabase.functions.invoke (user JWT verified by the
// platform, verify_jwt on). It only reads the user's items, and as the user, so Row Level
// Security decides what it can see. It never changes them.
import { callGemini } from '../_shared/gemini.ts';
import { addDays, RequestError } from '../_shared/logic.ts';
import { admin, json, requireUser, servePost } from '../_shared/server.ts';
import {
  EXPIRED_GRACE_DAYS,
  geminiRequestBodies,
  MAX_HISTORY,
  parseAnswer,
  titleFrom,
  validateRequest,
  type Answer,
  type ChatMessage,
  type KitchenItem,
  type Preferences,
} from './logic.ts';
import type { Recipe } from './recipes.ts';

const MODEL = Deno.env.get('ASSISTANT_MODEL') ?? 'gemini-3.5-flash-lite';
const PER_USER_PER_HOUR = Number(Deno.env.get('ASSISTANT_LIMIT_PER_USER_HOUR') ?? 30);
const GLOBAL_PER_DAY = Number(Deno.env.get('ASSISTANT_LIMIT_GLOBAL_DAY') ?? 100);

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const conversationGone = () =>
  new RequestError(404, 'conversation_gone', 'This chat was deleted. Start a new one.');

servePost('kitchen-assistant', 'Something went wrong. Try asking again.', async (req) => {
  const { userId, userClient } = await requireUser(req);
  const body = validateRequest(await req.json().catch(() => null));

  /** The answer already saved for this request, if the app is asking again after a lost reply. */
  const savedAnswer = async () => {
    const { data, error } = await userClient
      .from('chat_messages')
      .select('conversation_id, content, recipes(id, recipe, cooked_at)')
      .eq('request_id', body.requestId)
      .eq('role', 'assistant')
      .order('position', { referencedTable: 'recipes' })
      .maybeSingle();
    if (error) throw error;
    return (
      data && {
        conversationId: data.conversation_id as string,
        reply: data.content as string,
        recipes: data.recipes,
      }
    );
  };
  const saved = await savedAnswer();
  if (saved) return json(200, saved);

  // --- What the question is about ---------------------------------------------------------
  let history: ChatMessage[] = [];
  if (body.conversationId) {
    const [conversation, messages] = await Promise.all([
      userClient
        .from('chat_conversations')
        .select('id')
        .eq('id', body.conversationId)
        .maybeSingle(),
      userClient
        .from('chat_messages')
        .select('role, content, recipes(recipe)')
        .eq('conversation_id', body.conversationId)
        .order('seq', { ascending: false })
        .order('position', { referencedTable: 'recipes' })
        .limit(MAX_HISTORY),
    ]);
    if (conversation.error || messages.error) throw conversation.error ?? messages.error;
    if (!conversation.data) throw conversationGone();
    history = messages.data
      .map(({ role, content, recipes }): ChatMessage => ({
        role,
        content,
        recipes: (recipes as { recipe: Recipe }[]).map((r) => r.recipe),
      }))
      .reverse();
  }
  const [items, preferences] = await Promise.all([
    userClient
      .from('items')
      .select('id, name, quantity, storage, expires_on')
      .eq('status', 'active')
      .gte('expires_on', addDays(body.today, -EXPIRED_GRACE_DAYS))
      .order('expires_on', { ascending: true }),
    userClient
      .from('kitchen_preferences')
      .select('allergies, diet, dislikes, servings')
      .maybeSingle(),
  ]);
  // Answering without the allergies could hurt someone, so a failed read stops here.
  if (items.error || preferences.error) throw items.error ?? preferences.error;

  // --- Limits (counted before asking, so failures can't be used to dodge them) ---------------
  const turn = await admin.rpc('take_chat_turn', {
    p_user_id: userId,
    p_user_hour_limit: PER_USER_PER_HOUR,
    p_global_day_limit: GLOBAL_PER_DAY,
  });
  if (turn.error) throw turn.error;
  if (turn.data === 'user_limit') {
    throw new RequestError(
      429,
      'rate_limited',
      "That's a lot of questions for one hour. Try again later.",
    );
  }
  if (turn.data !== 'ok') {
    throw new RequestError(
      429,
      'daily_cap',
      "That's all the questions for today. Come back tomorrow.",
    );
  }

  // --- Ask ----------------------------------------------------------------------------------
  const { reply, recipes } = await ask({
    message: body.message,
    today: body.today,
    items: items.data as KitchenItem[],
    preferences: preferences.data as Preferences | null,
    history,
    canShow: body.canShow,
  });

  // --- Save ---------------------------------------------------------------------------------
  const turnSaved = await admin.rpc('save_chat_turn', {
    p_user_id: userId,
    p_request_id: body.requestId,
    p_title: titleFrom(body.message),
    p_question: body.message,
    p_answer: reply,
    p_recipes: recipes,
    p_conversation_id: body.conversationId,
  });
  if (turnSaved.error?.code === FOREIGN_KEY_VIOLATION) throw conversationGone();
  // Already saved means the same request arrived twice and the other one finished first.
  if (turnSaved.error && turnSaved.error.code !== UNIQUE_VIOLATION) throw turnSaved.error;

  const answer = await savedAnswer();
  // Deleted in the moment between saving and reading.
  if (!answer) throw conversationGone();
  return json(200, answer);
});

async function ask(input: Parameters<typeof geminiRequestBodies>[0]): Promise<Answer> {
  try {
    return parseAnswer(
      await callGemini({
        model: MODEL,
        bodies: geminiRequestBodies(input),
        messages: {
          notConfigured: "The kitchen assistant isn't set up yet.",
          failed: "The AI service couldn't answer that. Try again in a minute.",
        },
      }),
      input,
    );
  } catch (error) {
    // Nothing usable came back, for example because the AI refused.
    if (error instanceof RequestError && error.code === 'ai_bad_response') {
      throw new RequestError(502, error.code, "I couldn't answer that. Try asking another way.");
    }
    throw error;
  }
}
