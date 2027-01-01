/** Switching accounts: each user sees only their own items, on this phone only. */
import { describe, expect, jest } from '@jest/globals';
import { Alert } from 'react-native';

import { item } from '@/test-utils/fixtures';
import {
  appTest,
  fakeBackend,
  fireEvent,
  renderApp,
  screen,
  waitFor,
} from '@/test-utils/render-app';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use import
jest.mock('@/lib/supabase', () => require('@/test-utils/fake-supabase').fakeSupabaseModule());

const MY_ID = '00000000-0000-4000-8000-00000000abcd';
const MY_EMAIL = 'me@example.com';

/** Presses the confirm button (never Cancel) of every dialog. */
const confirmDialogs = () =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find((b) => b.text !== 'Cancel')?.onPress?.();
  });

/** Opens the app as a guest with bread, then gets as far as typing the emailed code. */
async function startSignIn() {
  fakeBackend().accounts[MY_EMAIL] = MY_ID;
  fakeBackend().seedItems([item('Guest bread', 4), item('My cheese', 9, { user_id: MY_ID })]);
  await renderApp();
  await screen.findByText('Guest bread');

  await fireEvent.press(screen.getByLabelText(/Settings/));
  await fireEvent.press(await screen.findByRole('button', { name: /Sign in to an existing/ }));
  await fireEvent.changeText(await screen.findByLabelText('Email address'), MY_EMAIL);
  await fireEvent.press(screen.getByRole('button', { name: /Email me a code/ }));
  await fireEvent.changeText(await screen.findByLabelText('Code from the email'), '12345678');
}

describe('Account', () => {
  appTest('signing in swaps the guest’s items for the account’s', async () => {
    const alert = confirmDialogs();
    await startSignIn();
    await fireEvent.press(screen.getByRole('button', { name: /^Sign in/ }));
    expect(await screen.findByText(`Signed in as ${MY_EMAIL}.`)).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText(/Kitchen/));
    expect(await screen.findByText('My cheese')).toBeOnTheScreen();
    expect(screen.queryByText('Guest bread')).toBeNull();
    alert.mockRestore();
  });

  appTest('signing out leaves other phones signed in and starts an empty kitchen', async () => {
    const alert = confirmDialogs();
    await startSignIn();
    await fireEvent.press(screen.getByRole('button', { name: /^Sign in/ }));
    await fireEvent.press(await screen.findByRole('button', { name: /Sign out/ }));

    // Back to a guest, on the Kitchen tab again.
    expect(await screen.findByText('Guest bread')).toBeOnTheScreen();
    expect(screen.queryByText('My cheese')).toBeNull();
    expect(fakeBackend().calls.find((c) => c.name === 'auth.signOut')?.args).toEqual({
      scope: 'local',
    });
    alert.mockRestore();
  });

  appTest('asking for a new code clears the wrong-code message', async () => {
    const alert = confirmDialogs();
    await startSignIn();
    fakeBackend().failNext('auth.verifyOtp', 'Token has expired or is invalid');
    await fireEvent.press(screen.getByRole('button', { name: /^Sign in/ }));
    expect(await screen.findByText(/That code is wrong or has expired/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: /Send a new code/ }));
    await waitFor(() => expect(screen.queryByText(/That code is wrong/)).toBeNull());
    alert.mockRestore();
  });
});
