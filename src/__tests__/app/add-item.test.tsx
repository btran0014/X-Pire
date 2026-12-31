/**
 * Adding an item by hand: validation, the USDA FoodKeeper suggestion that fills in the use-by
 * date, and what gets saved.
 */
import { describe, expect, jest } from '@jest/globals';

import { inDays, MILK_SHELF_LIFE, today } from '@/test-utils/fixtures';
import { appTest, fakeBackend, fireEvent, renderApp, screen } from '@/test-utils/render-app';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use import
jest.mock('@/lib/supabase', () => require('@/test-utils/fake-supabase').fakeSupabaseModule());

describe('Add item', () => {
  appTest('opens from the empty kitchen', async () => {
    await renderApp();
    await fireEvent.press(await screen.findByRole('button', { name: /Add by hand/ }));

    expect(await screen.findByText('New item')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Add to kitchen/ })).toBeOnTheScreen();
  });

  appTest('asks for a name and a use-by date before saving', async () => {
    await renderApp('/item/new');

    await fireEvent.press(await screen.findByRole('button', { name: /Add to kitchen/ }));

    expect(await screen.findByText('Enter a name')).toBeOnTheScreen();
    expect(
      screen.getByText('Choose a use-by date, or pick a USDA match under the name.'),
    ).toBeOnTheScreen();
    expect(fakeBackend().calls.map((c) => c.name)).not.toContain('items.insert');
  });

  appTest('fills the date from a USDA match and saves the item', async () => {
    fakeBackend().seedShelfLife([MILK_SHELF_LIFE]);
    await renderApp('/');
    await screen.findByText('Your kitchen is empty');
    await fireEvent.press(screen.getByRole('button', { name: 'Add an item by hand' }));

    await fireEvent.changeText(await screen.findByLabelText('Item name'), 'milk');
    expect(await screen.findByText('USDA FoodKeeper matches')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText(/^Milk/));
    await fireEvent.press(screen.getByRole('button', { name: /Add to kitchen/ }));

    // Back on the kitchen screen with the new item.
    expect(await screen.findByText('1 item, nothing urgent')).toBeOnTheScreen();
    const insert = fakeBackend().calls.find((c) => c.name === 'items.insert');
    expect(insert?.args).toMatchObject({
      payload: {
        storage: 'fridge',
        quantity: 1,
        purchased_on: today(),
        expires_on: inDays(7),
        expiry_source: 'foodkeeper',
      },
    });
  });

  appTest('says when nothing in USDA FoodKeeper matches', async () => {
    await renderApp('/item/new');
    await fireEvent.changeText(await screen.findByLabelText('Item name'), 'dragon fruit jam');

    expect(
      await screen.findByText('No USDA match. You can still pick an expiry date yourself.'),
    ).toBeOnTheScreen();
  });

  appTest('keeps the form and shows the error when saving fails', async () => {
    fakeBackend().seedShelfLife([MILK_SHELF_LIFE]);
    fakeBackend().failNext('items.insert', 'Network request failed');
    await renderApp('/item/new');

    await fireEvent.changeText(await screen.findByLabelText('Item name'), 'milk');
    await fireEvent.press(await screen.findByText(/^Milk/));
    await fireEvent.press(screen.getByRole('button', { name: /Add to kitchen/ }));

    expect(await screen.findByText(/connection|Couldn.t save/i)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Add to kitchen/ })).toBeOnTheScreen();
  });
});
