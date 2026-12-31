/** Opening an item from the kitchen, marking it used or thrown out, and deleting it. */
import { describe, expect, jest } from '@jest/globals';
import { Alert } from 'react-native';

import { inDays, item, MILK_SHELF_LIFE } from '@/test-utils/fixtures';
import { appTest, fakeBackend, fireEvent, renderApp, screen } from '@/test-utils/render-app';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use import
jest.mock('@/lib/supabase', () => require('@/test-utils/fake-supabase').fakeSupabaseModule());

async function openMilk() {
  fakeBackend().seedItems([item('Milk', 3), item('Eggs', 12)]);
  await renderApp();
  await fireEvent.press(await screen.findByLabelText(/^Milk,/));
  return screen.findByRole('button', { name: /Used it up/ });
}

describe('Item detail', () => {
  appTest('"Used it up" marks the item consumed and takes it out of the kitchen', async () => {
    await fireEvent.press(await openMilk());

    expect(await screen.findByText(/^1 item/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Milk,/)).toBeNull();
    const update = fakeBackend().calls.find((c) => c.name === 'items.update');
    expect(update?.args).toMatchObject({ payload: { status: 'consumed' } });
  });

  appTest('"Threw out" marks the item discarded', async () => {
    await openMilk();
    await fireEvent.press(screen.getByRole('button', { name: /Threw out/ }));

    await screen.findByText(/^1 item/);
    const update = fakeBackend().calls.find((c) => c.name === 'items.update');
    expect(update?.args).toMatchObject({ payload: { status: 'discarded' } });
  });

  appTest('Delete asks first, and Cancel keeps the item', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === 'Cancel')?.onPress?.();
    });
    await openMilk();
    await fireEvent.press(screen.getByRole('button', { name: /Delete/ }));

    expect(alert).toHaveBeenCalledWith(
      'Delete item?',
      expect.stringContaining('"Milk"'),
      expect.anything(),
      expect.anything(),
    );
    expect(fakeBackend().calls.map((c) => c.name)).not.toContain('items.delete');
    alert.mockRestore();
  });

  appTest('Delete removes the item once confirmed', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === 'Delete')?.onPress?.();
    });
    await openMilk();
    await fireEvent.press(screen.getByRole('button', { name: /Delete/ }));

    expect(await screen.findByText(/^1 item/)).toBeOnTheScreen();
    expect(fakeBackend().calls.map((c) => c.name)).toContain('items.delete');
    alert.mockRestore();
  });

  appTest('a USDA match without a date does not claim the old date', async () => {
    fakeBackend().seedShelfLife([
      { ...MILK_SHELF_LIFE, min_days: null, max_days: null, tips: 'Use the date on the package' },
    ]);
    await openMilk();
    await fireEvent.changeText(screen.getByLabelText('Item name'), 'milk');
    await fireEvent.press(await screen.findByRole('button', { name: /reduced-fat/ }));
    await screen.findByText('Use the date on the package');
    await fireEvent.press(screen.getByRole('button', { name: /Save changes/ }));

    await screen.findByText(/^2 items/);
    const update = fakeBackend().calls.find((c) => c.name === 'items.update');
    expect(update?.args).toMatchObject({
      payload: { expires_on: inDays(3), expiry_source: 'manual' },
    });
  });

  appTest('a missing item says so and offers a way back', async () => {
    await renderApp('/item/does-not-exist');

    expect(await screen.findByText('This item no longer exists.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /Back to kitchen/ }));
    expect(await screen.findByText('Your kitchen is empty')).toBeOnTheScreen();
  });
});
