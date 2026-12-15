import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

const API_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY!;

// Lets the functions run outside Docker (e.g. with `deno run`) when SUPABASE_FUNCTIONS_URL is set.
if (process.env.SUPABASE_FUNCTIONS_URL) {
  (supabase as unknown as { functionsUrl: URL }).functionsUrl = new URL(
    process.env.SUPABASE_FUNCTIONS_URL,
  );
}

/** A second, separate guest, for checking that users can't see each other's data. */
export async function otherGuest(): Promise<SupabaseClient<Database>> {
  const client = createClient<Database>(API_URL, KEY, { auth: { persistSession: false } });
  const { error } = await client.auth.signInAnonymously();
  if (error) throw error;
  return client;
}

/** Signs the app's own client in as a brand-new guest and returns their user id. */
export async function newAppGuest(): Promise<string> {
  await supabase.auth.signOut();
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return data.user!.id;
}

/** Service-role client for checks that RLS would hide. Local stack only. */
export const admin = createClient<Database>(API_URL, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

export const isoDaysFrom = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
