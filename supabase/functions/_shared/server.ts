// What every AI edge function needs around its own work: replies, keys and who is calling.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { RequestError } from './logic.ts';

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

function readKey(jsonVar: string, legacyVar: string): string {
  const raw = Deno.env.get(jsonVar);
  if (raw) {
    try {
      const key = JSON.parse(raw)?.default;
      if (typeof key === 'string' && key) return key;
    } catch {
      // fall through to the legacy variable
    }
  }
  const legacy = Deno.env.get(legacyVar);
  if (!legacy) throw new Error(`Missing ${jsonVar} / ${legacyVar}`);
  return legacy;
}

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const PUBLISHABLE_KEY = readKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const SECRET_KEY = readKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');

/** Bypasses Row Level Security: only for rows the app must not write itself. */
export const admin = createClient(SUPABASE_URL, SECRET_KEY, { auth: { persistSession: false } });

/** The signed-in caller, and a client that can only reach what they can. */
export async function requireUser(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const userClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data: claims, error } = await userClient.auth.getClaims(token);
  const userId = claims?.claims?.sub;
  if (error || !userId) throw new RequestError(401, 'unauthorized', 'Please sign in again.');
  return { userId, userClient };
}

/** Serves POST requests, turning thrown errors into replies the app understands. */
export function servePost(
  name: string,
  fallback: string,
  handler: (req: Request) => Promise<Response>,
) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
    try {
      return await handler(req);
    } catch (error) {
      if (error instanceof RequestError) {
        return json(error.status, { error: error.code, message: error.message });
      }
      console.error(`${name} failed`, error);
      return json(500, { error: 'internal', message: fallback });
    }
  });
}
