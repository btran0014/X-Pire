/** The assistant tab: asking, failing, past chats, allergies and diet. The AI is faked. */
import { describe, expect, jest } from '@jest/globals';
import { Alert } from 'react-native';

import type { Question } from '@/features/assistant/api';
import { item, today } from '@/test-utils/fixtures';
import {
  act,
  appTest,
  fakeBackend,
  fireEvent,
  renderApp,
  screen,
  waitFor,
} from '@/test-utils/render-app';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use import
jest.mock('@/lib/supabase', () => require('@/test-utils/fake-supabase').fakeSupabaseModule());

/** Answers like the real function: saves the turn, and returns a saved answer for a known id. */
function assistantSays(...replies: string[]) {
  const backend = fakeBackend();
  backend.functions['kitchen-assistant'] = async (body) => {
    const { conversationId, message, requestId } = body as Question;
    const reply = replies.length > 1 ? replies.shift()! : replies[0]!;
    const id = conversationId ?? backend.seedChat(message, []);
    backend.addTurn(id, requestId, message, reply);
    return { conversationId: id, reply };
  };
}

const asked = () =>
  fakeBackend()
    .calls.filter((c) => c.name === 'functions.kitchen-assistant')
    .map((c) => c.args as Question);

async function ask(text: string) {
  await fireEvent.changeText(await screen.findByLabelText('Ask Julienne'), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
}

describe('Assistant', () => {
  appTest('asks a question built from food that needs eating, then a follow-up', async () => {
    fakeBackend().seedItems([item('Spinach', 1), item('Milk', 2)]);
    assistantSays(
      'Make a frittata:\n1. Whisk the eggs.\n2. Add the spinach.',
      'Leave out the milk.',
    );
    await renderApp('/assistant');

    await fireEvent.press(
      await screen.findByRole('button', { name: /cook with the spinach and milk/ }),
    );
    expect(await screen.findByText('Whisk the eggs.')).toBeOnTheScreen();
    expect(screen.queryByText('What can I help with?')).not.toBeOnTheScreen();

    await ask('And without milk?');
    expect(await screen.findByText('Leave out the milk.')).toBeOnTheScreen();
    expect(screen.getByText('Whisk the eggs.')).toBeOnTheScreen();

    const [first, second] = asked();
    expect(first).toMatchObject({
      conversationId: null,
      message: 'What can I cook with the spinach and milk?',
      today: today(),
    });
    expect(second!.conversationId).toBe(fakeBackend().tables.chat_conversations[0]!.id);
    expect(second!.requestId).not.toBe(first!.requestId);
  });

  appTest('asks again with the same id after losing the connection', async () => {
    assistantSays('Soup.');
    fakeBackend().failNext('functions.kitchen-assistant');
    await renderApp('/assistant');

    await ask('Dinner?');
    expect(await screen.findByText(/Can't reach the server/)).toBeOnTheScreen();
    expect(screen.getByText('Dinner?')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Soup.')).toBeOnTheScreen();
    const [first, second] = asked();
    expect(second).toEqual(first);
  });

  appTest('says when the questions are used up', async () => {
    fakeBackend().refuseNext('kitchen-assistant', 'daily_cap', "That's all for today.");
    await renderApp('/assistant');
    await ask('Dinner?');
    expect(await screen.findByText("That's all for today.")).toBeOnTheScreen();
  });

  appTest('waits for an answer before sending another question', async () => {
    let finish = () => {};
    fakeBackend().functions['kitchen-assistant'] = () =>
      new Promise((resolve) => {
        finish = () => resolve({ conversationId: 'chat-1', reply: 'Soup.' });
      });
    await renderApp('/assistant');
    await ask('Dinner?');
    expect(await screen.findByText('Julienne is thinking…')).toBeOnTheScreen();

    await ask('Hello?');
    expect(asked()).toHaveLength(1);

    await act(async () => finish());
    expect(await screen.findByText('Soup.')).toBeOnTheScreen();
  });

  appTest('an answer that arrives after starting a new chat stays in its own chat', async () => {
    let finish = () => {};
    fakeBackend().functions['kitchen-assistant'] = () =>
      new Promise((resolve) => {
        finish = () => resolve({ conversationId: 'chat-1', reply: 'Soup.' });
      });
    await renderApp('/assistant');
    await ask('Dinner?');
    await fireEvent.press(await screen.findByRole('button', { name: 'New chat' }));
    expect(await screen.findByText('What can I help with?')).toBeOnTheScreen();

    await act(async () => finish());
    expect(screen.queryByText('Soup.')).not.toBeOnTheScreen();
    expect(screen.getByText('What can I help with?')).toBeOnTheScreen();
  });

  appTest('opens a past chat, and starts fresh once it is deleted', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text !== 'Cancel')?.onPress?.();
    });
    fakeBackend().seedChat('Soup ideas', [['Soup ideas', 'Try leek and potato.']]);
    await renderApp('/assistant');

    await fireEvent.press(await screen.findByRole('button', { name: 'Past chats' }));
    await fireEvent.press(await screen.findByText('Soup ideas'));
    expect(await screen.findByText('Try leek and potato.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Past chats' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete Soup ideas' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Ask something' }));
    expect(await screen.findByText('What can I help with?')).toBeOnTheScreen();
    expect(screen.queryByText('Try leek and potato.')).not.toBeOnTheScreen();
    expect(fakeBackend().tables.chat_messages).toEqual([]);
    alert.mockRestore();
  });

  appTest(
    'moves the question to a new chat when its chat was deleted on another phone',
    async () => {
      const id = fakeBackend().seedChat('Soup ideas', [['Soup ideas', 'Leek and potato.']]);
      assistantSays('Then carrot.');
      await renderApp(`/assistant?chat=${id}`);
      await screen.findByText('Leek and potato.');

      fakeBackend().refuseNext('kitchen-assistant', 'conversation_gone', 'This chat was deleted.');
      await ask('No leeks');
      await fireEvent.press(await screen.findByRole('button', { name: 'Ask in a new chat' }));

      expect(await screen.findByText('Then carrot.')).toBeOnTheScreen();
      expect(screen.queryByText('Leek and potato.')).not.toBeOnTheScreen();
      expect(asked().at(-1)!.conversationId).toBeNull();
    },
  );
});

describe('Allergies and diet', () => {
  const saved = () => fakeBackend().tables.kitchen_preferences[0];

  appTest('saves each change at once, typed ones too', async () => {
    await renderApp('/assistant/preferences');
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Peanuts' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Vegetarian' }));
    await fireEvent.changeText(screen.getByLabelText('Another allergy'), 'kiwi');
    await fireEvent(screen.getByLabelText('Another allergy'), 'blur');

    expect(await screen.findByRole('checkbox', { name: 'Kiwi' })).toBeChecked();
    await waitFor(() =>
      expect(saved()).toMatchObject({ allergies: ['Peanuts', 'Kiwi'], diet: ['Vegetarian'] }),
    );
  });

  appTest('says so when a change could not be saved, and unticks it again', async () => {
    fakeBackend().failNext('kitchen_preferences.upsert', 'permission denied');
    await renderApp('/assistant/preferences');
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Peanuts' }));

    expect(await screen.findByText("That wasn't saved. Please change it again.")).toBeOnTheScreen();
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Peanuts' })).not.toBeChecked(),
    );
  });

  appTest('never shows empty allergies when they could not be loaded', async () => {
    fakeBackend().failNext('kitchen_preferences.select', 'permission denied', 2);
    await renderApp('/assistant/preferences');
    expect(
      await screen.findByText("Couldn't load your allergies and diet", {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: 'Peanuts' })).not.toBeOnTheScreen();
  });
});
