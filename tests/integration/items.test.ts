/** The app's item and shelf-life code against the real local database, auth and RLS. */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { createClient } from '@supabase/supabase-js';

import {
  deleteItem,
  fetchActiveItems,
  fetchItem,
  insertItem,
  insertItems,
  searchShelfLife,
  updateItem,
} from '@/features/items/api';
import { todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

import { admin, isoDaysFrom, newAppGuest, otherGuest } from './helpers';

const today = todayIso();
let me: string;

beforeAll(async () => {
  me = await newAppGuest();
});
afterAll(async () => {
  await supabase.auth.signOut();
});

describe('items', () => {
  it('saves, lists soonest first, updates and deletes an item', async () => {
    const milk = await insertItem({
      name: 'Milk',
      purchased_on: today,
      expires_on: isoDaysFrom(today, 7),
      storage: 'fridge',
      quantity: 1,
      expiry_source: 'manual',
    });
    const fish = await insertItem({
      name: 'Salmon',
      purchased_on: today,
      expires_on: isoDaysFrom(today, 1),
      storage: 'fridge',
      quantity: 1,
      expiry_source: 'manual',
    });
    expect(milk.user_id).toBe(me);
    expect(milk.status).toBe('active');

    expect((await fetchActiveItems()).map((i) => i.name)).toEqual(['Salmon', 'Milk']);

    await updateItem(fish.id, { status: 'consumed' });
    expect((await fetchActiveItems()).map((i) => i.name)).toEqual(['Milk']);
    expect((await fetchItem(fish.id))?.status).toBe('consumed');

    await deleteItem(milk.id);
    expect(await fetchItem(milk.id)).toBeNull();
  });

  it('saves a batch from a scan', async () => {
    const rows = await insertItems([
      {
        name: 'Eggs',
        purchased_on: today,
        expires_on: isoDaysFrom(today, 21),
        storage: 'fridge',
        quantity: 12,
        expiry_source: 'foodkeeper',
      },
      {
        name: 'Peas',
        purchased_on: today,
        expires_on: isoDaysFrom(today, 240),
        storage: 'freezer',
        quantity: 1,
        expiry_source: 'ai',
      },
    ]);
    expect(rows).toHaveLength(2);
  });

  it('rejects bad data the database guards against', async () => {
    await expect(
      insertItem({
        name: '',
        purchased_on: today,
        expires_on: today,
        storage: 'fridge',
        quantity: 1,
        expiry_source: 'manual',
      }),
    ).rejects.toMatchObject({ code: expect.any(String) });
    await expect(
      insertItem({
        name: 'Bread',
        purchased_on: today,
        expires_on: today,
        storage: 'fridge',
        quantity: 0,
        expiry_source: 'manual',
      }),
    ).rejects.toMatchObject({ code: expect.any(String) });
  });

  it("keeps each guest's items private", async () => {
    const mine = await insertItem({
      name: 'Private cheese',
      purchased_on: today,
      expires_on: isoDaysFrom(today, 30),
      storage: 'fridge',
      quantity: 1,
      expiry_source: 'manual',
    });
    const stranger = await otherGuest();

    const seen = await stranger.from('items').select('id').eq('id', mine.id);
    expect(seen.data).toEqual([]);

    const changed = await stranger
      .from('items')
      .update({ name: 'Taken' })
      .eq('id', mine.id)
      .select();
    expect(changed.data).toEqual([]);
    const removed = await stranger.from('items').delete().eq('id', mine.id).select();
    expect(removed.data).toEqual([]);

    // Even naming someone else as the owner is refused.
    const spoofed = await stranger.from('items').insert({
      user_id: me,
      name: 'Spoof',
      purchased_on: today,
      expires_on: today,
      storage: 'fridge',
      quantity: 1,
      expiry_source: 'manual',
    });
    expect(spoofed.error).not.toBeNull();

    expect((await fetchItem(mine.id))?.name).toBe('Private cheese');
  });
});

describe('USDA FoodKeeper search', () => {
  it('finds shelf life for common foods in the right place', async () => {
    const fridge = await searchShelfLife('milk', 'fridge');
    expect(fridge.length).toBeGreaterThan(0);
    expect(fridge.every((r) => r.storage === 'fridge')).toBe(true);
    expect(fridge[0].name.toLowerCase()).toContain('milk');
  });

  it('returns nothing for gibberish', async () => {
    expect(await searchShelfLife('zzqxj', null)).toEqual([]);
  });
});

describe('who can read what', () => {
  it('a signed-out caller sees no items', async () => {
    const anon = createClient(
      process.env.EXPO_PUBLIC_SUPABASE_URL!,
      process.env.EXPO_PUBLIC_SUPABASE_KEY!,
      { auth: { persistSession: false } },
    );
    const { data } = await anon.from('items').select('id');
    expect(data ?? []).toEqual([]);
    const all = await admin.from('items').select('id', { count: 'exact', head: true });
    expect(all.count).toBeGreaterThan(0);
  });
});
