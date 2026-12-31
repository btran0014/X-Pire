/**
 * Renders the whole app (every route in src/app, the real root layout, auth gate and data hooks)
 * against the in-memory Supabase from fake-supabase.ts. Use from a test that has mocked
 * '@/lib/supabase' with fakeSupabaseModule():
 *
 *   appTest('shows the empty shelf', async () => {
 *     await renderApp();
 *     expect(await screen.findByText('Nothing on the shelf')).toBeOnTheScreen();
 *   });
 */
import { it } from '@jest/globals';
import { renderRouter, type RenderRouterResult } from 'expo-router/testing-library';

import { resetFakeBackend } from './fake-supabase';

export { fakeBackend, FAKE_USER_ID, resetFakeBackend } from './fake-supabase';
export { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';

let mounted: RenderRouterResult | null = null;

/** Opens the app at `url` (default: the Kitchen tab). Call inside appTest. */
export async function renderApp(url = '/') {
  mounted = await renderRouter('./src/app', { initialUrl: url });
  return mounted;
}

/**
 * A test that starts with an empty fake backend and always unmounts the app at the end, inside
 * the test. (Unmounting the whole app from an afterEach hook, or leaving it to the testing
 * library's automatic cleanup, leaves the next render hanging.)
 */
export function appTest(name: string, fn: () => Promise<void>, timeout = 15_000) {
  it(
    name,
    async () => {
      resetFakeBackend();
      try {
        await fn();
      } finally {
        await mounted?.unmount();
        mounted = null;
      }
    },
    timeout,
  );
}
