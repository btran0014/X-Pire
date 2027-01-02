/**
 * The kitchen assistant on the backend: the real kitchen-assistant edge function and database,
 * with a fake Gemini (no paid calls).
 */
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { FunctionsHttpError } from '@supabase/supabase-js';

import { insertItem } from '@/features/items/api';
import { todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

import { admin, isoDaysFrom, newAppGuest, otherGuest } from './helpers';
import { CHAT_REPLY, startMockGemini, type MockGemini } from './mock-gemini';

const today = todayIso();
const PLAIN_REPLY = CHAT_REPLY.replaceAll('**', '');
let gemini: MockGemini;
let me = '';

type Answer = {
  conversationId: string;
  reply: string;
  recipes: { id: string; recipe: any; cooked_at: string | null }[];
  messageId: string;
  actions: any[];
};

async function ask(
  message: string,
  options: { conversationId?: string | null; requestId?: string; canShow?: string[] } = {},
): Promise<Answer> {
  const { data, error } = await supabase.functions.invoke<Answer>('kitchen-assistant', {
    body: { conversationId: null, requestId: randomUUID(), ...options, message, today },
  });
  if (error instanceof FunctionsHttpError) throw await error.context.json();
  if (error) throw error;
  return data!;
}

const addFood = (name: string, days: number) =>
  insertItem({ name, purchased_on: today, expires_on: isoDaysFrom(today, days) });

const lastQuestion = (): string => gemini.requests.at(-1)?.body.contents.at(-1).parts[0].text;

const messages = async () => {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('role, content')
    .order('seq', { ascending: true });
  if (error) throw error;
  return data.map((m) => `${m.role}: ${m.content}`);
};

beforeAll(async () => {
  gemini = await startMockGemini();
});
afterAll(async () => {
  await gemini.close();
  await supabase.auth.signOut();
});
beforeEach(async () => {
  // One guest for most tests, wiped in between: local auth allows 30 guest sign-ins an hour.
  const { data } = await supabase.auth.getSession();
  if (!me || data.session?.user.id !== me) me = await newAppGuest();
  for (const table of ['chat_usage', 'chat_conversations', 'kitchen_preferences', 'items'] as const)
    await admin.from(table).delete().eq('user_id', me);
  gemini.requests.length = 0;
});

describe('kitchen-assistant', () => {
  it('answers from the food and allergies of the person asking, and nobody else', async () => {
    const other = await otherGuest();
    await other
      .from('items')
      .insert({ name: 'Their lobster', purchased_on: today, expires_on: today });
    await addFood('Spinach', 1);
    await addFood('Forgotten ham', -5);
    await supabase.from('kitchen_preferences').insert({ allergies: ['Peanuts'], servings: 3 });

    const answer = await ask('What should I eat first?');

    expect(answer.reply).toBe(PLAIN_REPLY);
    const question = lastQuestion();
    // No refs and no cards: this is what an app without recipe cards sends.
    expect(question).toContain('- Spinach | quantity 1 | fridge | use by tomorrow');
    expect(answer.recipes).toEqual([]);
    expect(question).toContain('Allergies: Peanuts');
    expect(question).toContain('Usually cooks for: 3');
    expect(question).not.toContain('lobster');
    expect(question).not.toContain('Forgotten ham');

    expect(await messages()).toEqual([
      'user: What should I eat first?',
      `assistant: ${PLAIN_REPLY}`,
    ]);
    const conversation = await supabase.from('chat_conversations').select('id, title').single();
    expect(conversation.data).toEqual({
      id: answer.conversationId,
      title: 'What should I eat first?',
    });
    // The other guest can't see any of it.
    expect((await other.from('chat_messages').select('id')).data).toEqual([]);
  });

  it('remembers the conversation', async () => {
    const first = await ask('Dinner ideas?');
    const second = await ask('Make it vegetarian', { conversationId: first.conversationId });

    expect(second.conversationId).toBe(first.conversationId);
    const contents = gemini.requests.at(-1)?.body.contents;
    expect(contents.map((c: { role: string }) => c.role)).toEqual(['user', 'model', 'user']);
    expect(contents[0].parts[0].text).toBe('Dinner ideas?');
    expect(await messages()).toHaveLength(4);
  });

  it('returns the saved answer when the same request is sent again', async () => {
    const requestId = randomUUID();
    const first = await ask('Dinner?', { requestId });
    const again = await ask('Dinner?', { requestId });

    expect(again).toEqual(first);
    expect(gemini.requests).toHaveLength(1);
    expect(await messages()).toHaveLength(2);
  });

  it("won't read or add to someone else's conversation", async () => {
    const mine = await ask('My secret dinner plan');
    await newAppGuest();
    gemini.requests.length = 0;

    await expect(
      ask('What did they say?', { conversationId: mine.conversationId }),
    ).rejects.toMatchObject({ error: 'conversation_gone' });
    expect(gemini.requests).toHaveLength(0);
  });

  it('deletes a conversation with its messages', async () => {
    const { conversationId } = await ask('Dinner?');
    const { error } = await supabase.from('chat_conversations').delete().eq('id', conversationId);
    expect(error).toBeNull();
    expect(await messages()).toEqual([]);
  });

  it.each([
    ['scenario:busy', 'ai_busy'],
    ['scenario:refused', 'ai_bad_response'],
    ['scenario:cut-off', 'ai_bad_response'],
  ])('saves nothing when the AI fails (%s)', async (message, code) => {
    await expect(ask(message, { canShow: ['recipes'] })).rejects.toMatchObject({ error: code });
    expect(await messages()).toEqual([]);
    expect((await supabase.from('chat_conversations').select('id')).data).toEqual([]);
  });

  it.each(['scenario:recipe', 'scenario:recipe-without-schema'])(
    'saves recipe cards linked to the food at home (%s)',
    async (message) => {
      const spinach = await addFood('Spinach', 1);
      await supabase.from('kitchen_preferences').insert({ allergies: ['Eggs'] });
      const requestId = randomUUID();

      const answer = await ask(message, { requestId, canShow: ['recipes'] });

      expect(answer.reply).toBe('Your spinach goes first.');
      // The half recipe is dropped.
      expect(answer.recipes).toHaveLength(1);
      const [card] = answer.recipes;
      expect(card!.recipe.ingredients).toMatchObject([
        { name: 'Spinach', source: 'kitchen', itemId: spinach.id },
        { name: 'Eggs', source: 'buy', itemId: null },
      ]);
      expect(card!.recipe.warnings).toEqual([{ allergy: 'Eggs', food: 'eggs' }]);

      // The same cards, not new ones, when the reply got lost.
      expect(await ask(message, { requestId, canShow: ['recipes'] })).toEqual(answer);

      // A follow-up tells the model what it suggested.
      await ask('Make it vegan', {
        conversationId: answer.conversationId,
        canShow: ['recipes'],
      });
      expect(gemini.requests.at(-1)?.body.contents[1].parts[0].text).toContain('Spinach omelette');

      // The app may say that it was cooked, and nothing else.
      const cooked = { cooked_at: new Date().toISOString() };
      expect((await supabase.from('recipes').update(cooked).eq('id', card!.id)).error).toBeNull();
      const edit = await supabase.from('recipes').update({ recipe: {} }).eq('id', card!.id);
      expect(edit.error?.code).toBe('42501');
    },
  );

  it('proposes changes, and carries them out once after they are confirmed', async () => {
    const milk = await addFood('Milk', 2);
    const food = async () =>
      (await supabase.from('items').select('name, status, quantity, expiry_source').order('name'))
        .data;

    const answer = await ask('scenario:changes', { canShow: ['recipes', 'changes'] });
    expect(answer.actions).toMatchObject([
      { kind: 'used_up', itemId: milk.id },
      // FoodKeeper's date, not the 300 days the AI made up.
      { kind: 'add', name: 'Spinach', quantity: 2, boughtOn: today, source: 'foodkeeper' },
    ]);
    expect(answer.actions[1].expiresOn < isoDaysFrom(today, 60)).toBe(true);
    expect(await food()).toMatchObject([{ name: 'Milk', status: 'active' }]);

    const confirm = () =>
      supabase.rpc('apply_chat_actions', {
        p_message_id: answer.messageId,
        p_chosen: [{ index: 0 }, { index: 1 }],
      });
    const first = await confirm();
    expect(first.error).toBeNull();
    expect(first.data).toEqual([
      { index: 0, done: true },
      { index: 1, done: true },
    ]);
    expect((await confirm()).data).toEqual(first.data);
    expect(await food()).toMatchObject([
      { name: 'Milk', status: 'consumed' },
      { name: 'Spinach', status: 'active', quantity: 2, expiry_source: 'foodkeeper' },
    ]);
  });

  it('does not propose changes to an app that cannot show them', async () => {
    await addFood('Milk', 2);
    const answer = await ask('scenario:changes', { canShow: ['recipes'] });
    expect(answer.actions).toEqual([]);
  });

  it('rejects a bad question before calling Gemini', async () => {
    await expect(ask('x'.repeat(1001))).rejects.toMatchObject({ error: 'message_too_long' });
    expect(gemini.requests).toHaveLength(0);
  });

  it('refuses callers who are not signed in', async () => {
    await supabase.auth.signOut();
    await expect(ask('Dinner?')).rejects.toMatchObject({ error: 'unauthorized' });
    expect(gemini.requests).toHaveLength(0);
  });

  it('limits how many questions one guest can ask per hour', async () => {
    // tests/integration/functions.env sets the limit to 4 for these tests.
    for (let i = 0; i < 4; i++) await ask(`Question ${i}`);
    await expect(ask('One more')).rejects.toMatchObject({ error: 'rate_limited' });
    expect(gemini.requests).toHaveLength(4);
    const usage = await admin
      .from('chat_usage')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', me);
    expect(usage.count).toBe(4);
  });
});
