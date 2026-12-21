import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { fakeBackend, FAKE_USER_ID, resetFakeBackend } from '@/test-utils/fake-supabase';

import { fetchAllItems } from '../all-items';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use import
jest.mock('@/lib/supabase', () => require('@/test-utils/fake-supabase').fakeSupabaseModule());

beforeEach(() => {
  resetFakeBackend();
  fakeBackend().session = {
    user: { id: FAKE_USER_ID, is_anonymous: true },
    access_token: 'fake-token',
  };
});

describe('fetchAllItems', () => {
  it('gets every item, past the 1000 rows Supabase returns at once', async () => {
    fakeBackend().seedItems(
      Array.from({ length: 2001 }, (_, i) => ({ name: `Item ${i}`, status: 'consumed' as const })),
    );
    const items = await fetchAllItems();
    expect(new Set(items.map((i) => i.id)).size).toBe(2001);
  });

  it('passes on a failure instead of exporting part of the list', async () => {
    fakeBackend().failNext('items.select', 'Network request failed');
    await expect(fetchAllItems()).rejects.toThrow('Network request failed');
  });
});
