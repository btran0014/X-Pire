/**
 * Kitchen tab, rendered as the whole app (router, auth gate, data hooks) on a fake backend.
 */
import { describe, expect, jest } from '@jest/globals';
import { AppState, BackHandler, type AppStateStatus } from 'react-native';

import { item } from '@/test-utils/fixtures';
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

describe('Kitchen', () => {
  appTest('signs in a new guest and shows an empty kitchen', async () => {
    await renderApp();

    expect(await screen.findByText('Your kitchen is empty')).toBeOnTheScreen();
    expect(screen.getByText('Nothing tracked yet')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Add by hand/ })).toBeOnTheScreen();
    expect(fakeBackend().calls.map((c) => c.name)).toEqual(
      expect.arrayContaining(['auth.signInAnonymously', 'items.select']),
    );
  });

  appTest('lists items soonest first and counts what to eat first', async () => {
    fakeBackend().seedItems([
      item('Yogurt', 20),
      item('Spinach', 2),
      item('Frozen peas', 90, { storage: 'freezer' }),
      item('Chicken thighs', -1),
    ]);
    await renderApp();

    expect(await screen.findByText('4 items, 2 to eat first')).toBeOnTheScreen();
    const names = screen
      .getAllByRole('button', { name: /Opens the item|,/ })
      .map((row) => row.props.accessibilityLabel as string)
      .filter((label) => /Yogurt|Spinach|peas|Chicken/.test(label))
      .map((label) => label.split(',')[0]);
    expect(names).toEqual(['Chicken thighs', 'Spinach', 'Yogurt', 'Frozen peas']);
  });

  appTest('filters by where food is kept', async () => {
    fakeBackend().seedItems([item('Milk', 5), item('Ice cream', 60, { storage: 'freezer' })]);
    await renderApp();
    await screen.findByText('Milk');

    await fireEvent.press(screen.getByRole('tab', { name: /Freezer/ }));

    await waitFor(() => expect(screen.queryByText('Milk')).not.toBeOnTheScreen());
    expect(screen.getByText('Ice cream')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: /Pantry/ }));
    expect(await screen.findByText('Nothing in the pantry.')).toBeOnTheScreen();
  });

  appTest('keeps the list to names and days, with the rest behind each "i"', async () => {
    fakeBackend().seedItems([
      item('Chicken thighs', -1, { quantity: 2, expiry_source: 'foodkeeper' }),
      item('Ice cream', 60, { storage: 'freezer', quantity: 3 }),
    ]);
    await renderApp();

    await fireEvent.press(await screen.findByRole('button', { name: 'More about Chicken thighs' }));
    expect(await screen.findByText('USDA estimate')).toBeOnTheScreen();
    expect(
      screen.getByText('This leaves your kitchen tomorrow, marked as thrown out.'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByText('USDA estimate')).not.toBeOnTheScreen());

    await fireEvent.press(screen.getByRole('button', { name: 'More about Ice cream' }));
    expect(await screen.findByText('Your date')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit item' }));
    expect(await screen.findByRole('button', { name: 'Save changes' })).toBeOnTheScreen();
  });

  appTest('shows a load error and recovers when Try again works', async () => {
    fakeBackend().seedItems([item('Milk', 5)]);
    // The app retries a failed load once, so fail both attempts.
    fakeBackend().failNext('items.select', 'Network request failed', 2);
    await renderApp();

    const retry = await screen.findByRole('button', { name: /Try again/ }, { timeout: 5000 });
    await fireEvent.press(retry);

    expect(await screen.findByText('Milk', {}, { timeout: 5000 })).toBeOnTheScreen();
  });

  appTest('Android back leaves select mode, but only on the Kitchen tab', async () => {
    const handlers: Parameters<typeof BackHandler.addEventListener>[1][] = [];
    const spy = jest
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation((_event, handler) => {
        handlers.push(handler);
        return { remove: () => void handlers.splice(handlers.indexOf(handler), 1) };
      });
    // Android asks the newest handler first and stops at the first one that says it's done.
    const pressBack = () =>
      act(async () => void [...handlers].reverse().some((handler) => handler({} as never)));

    fakeBackend().seedItems([item('Milk', 5)]);
    await renderApp();
    await fireEvent.press(await screen.findByRole('button', { name: 'Select' }));
    expect(await screen.findByText('Tap items to select them')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText(/Settings/));
    await screen.findByText('Guest account');
    await pressBack();
    await fireEvent.press(screen.getAllByLabelText(/Kitchen/)[0]!);
    expect(await screen.findByText('Tap items to select them')).toBeOnTheScreen();

    await pressBack();
    expect(await screen.findByText('1 item, nothing urgent')).toBeOnTheScreen();
    spy.mockRestore();
  });

  appTest('refreshes when the app is reopened, without the pull-to-refresh spinner', async () => {
    const listeners = new Set<(state: AppStateStatus) => void>();
    // Not jest.spyOn: this is already a mock, and restoring that would leave it doing nothing.
    const original = AppState.addEventListener;
    AppState.addEventListener = ((_type: string, listener: (state: AppStateStatus) => void) => {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    }) as never;
    const setAppState = (state: AppStateStatus) =>
      act(async () => listeners.forEach((listener) => listener(state)));

    fakeBackend().seedItems([item('Milk', 5)]);
    await renderApp();
    await screen.findByText('Milk');

    // Added from another phone while this one was in a pocket for a minute.
    await setAppState('background');
    fakeBackend().seedItems([item('Eggs', 12)]);
    const now = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(now + 60_000);
    await setAppState('active');

    expect(await screen.findByText('Eggs')).toBeOnTheScreen();
    clock.mockRestore();
    AppState.addEventListener = original;
  });

  appTest('shows why sign-in failed and offers to try again', async () => {
    fakeBackend().signInError = 'Anonymous sign-ins are disabled';
    await renderApp();

    expect(await screen.findByText('Something went wrong')).toBeOnTheScreen();
    expect(screen.getByText(/Anonymous sign-ins are turned off in Supabase/)).toBeOnTheScreen();

    fakeBackend().signInError = null;
    await fireEvent.press(screen.getByRole('button', { name: /Try again/ }));
    expect(await screen.findByText('Your kitchen is empty')).toBeOnTheScreen();
  });
});
