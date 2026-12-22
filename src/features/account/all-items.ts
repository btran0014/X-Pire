import { supabase } from '@/lib/supabase';

import type { Item } from '../items/types';

/** Supabase returns at most this many rows per request (`max_rows` in supabase/config.jsonc). */
const PAGE = 1000;

/** All of the user's items, including used-up and thrown-out ones, however many there are. */
export async function fetchAllItems(): Promise<Item[]> {
  const items: Item[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from('items')
      .select('*')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }) // a receipt's items share one created_at
      .range(items.length, items.length + PAGE - 1);
    if (error) throw error;
    items.push(...data);
    if (data.length < PAGE) return items;
  }
}
