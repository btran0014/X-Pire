/** Deleting an account removes the guest and everything they saved, and nobody else's. */
import { describe, expect, it } from '@jest/globals';

import { insertItem } from '@/features/items/api';
import { todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

import { admin, newAppGuest, otherGuest } from './helpers';

const today = todayIso();
const newItem = (name: string) => ({
  name,
  purchased_on: today,
  expires_on: today,
  storage: 'fridge' as const,
  quantity: 1,
  expiry_source: 'manual' as const,
});

describe('delete-account', () => {
  it("deletes the caller's account and data only", async () => {
    const me = await newAppGuest();
    const mine = await insertItem(newItem('Leftovers'));
    const stranger = await otherGuest();
    const theirs = await stranger.from('items').insert(newItem('Their soup')).select().single();

    const { data, error } = await supabase.functions.invoke('delete-account', { body: {} });
    expect(error).toBeNull();
    expect(data).toEqual({ deleted: true });

    expect((await admin.auth.admin.getUserById(me)).data.user).toBeNull();
    expect((await admin.from('items').select('id').eq('id', mine.id)).data).toEqual([]);
    expect((await admin.from('items').select('id').eq('id', theirs.data!.id)).data).toHaveLength(1);
  });

  it('refuses callers who are not signed in', async () => {
    await supabase.auth.signOut();
    const { error } = await supabase.functions.invoke('delete-account', { body: {} });
    expect(error).not.toBeNull();
    expect((error as { context: Response }).context.status).toBe(401);
  });
});
