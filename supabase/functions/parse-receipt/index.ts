// parse-receipt: reads a receipt photo with Gemini and returns item suggestions with expiry dates.
// Called by the app via supabase.functions.invoke (user JWT verified by the platform, verify_jwt on).
// The photo is passed straight to Gemini and never stored.
import { callGemini } from '../_shared/gemini.ts';
import { RequestError } from '../_shared/logic.ts';
import { admin, json, requireUser, servePost } from '../_shared/server.ts';
import {
  bestShelfLife,
  geminiRequestBody,
  needsFallback,
  parseModelOutput,
  toSuggestion,
  validateRequest,
  type ShelfLifeRow,
} from './logic.ts';

const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
const PER_USER_PER_HOUR = Number(Deno.env.get('SCAN_LIMIT_PER_USER_HOUR') ?? 20);
const GLOBAL_PER_DAY = Number(Deno.env.get('SCAN_LIMIT_GLOBAL_DAY') ?? 200);

servePost('parse-receipt', 'Something went wrong reading the receipt.', async (req) => {
  const { userId, userClient } = await requireUser(req);
  const body = validateRequest(await req.json().catch(() => null));

  // --- Rate limits (counted on attempts, so failures can't be used to dodge them) ------
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [mine, everyone] = await Promise.all([
    admin
      .from('receipts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('scanned_at', hourAgo),
    admin.from('receipts').select('id', { count: 'exact', head: true }).gte('scanned_at', dayAgo),
  ]);
  if (mine.error || everyone.error) throw mine.error ?? everyone.error;
  if ((mine.count ?? 0) >= PER_USER_PER_HOUR) {
    throw new RequestError(429, 'rate_limited', 'Too many scans this hour. Try again later.');
  }
  if ((everyone.count ?? 0) >= GLOBAL_PER_DAY) {
    throw new RequestError(
      429,
      'daily_cap',
      'Scanning is paused for today. Add items by hand for now.',
    );
  }

  const receipt = await admin.from('receipts').insert({ user_id: userId }).select('id').single();
  if (receipt.error) throw receipt.error;

  // --- Read the receipt ------------------------------------------------------------------
  const parsed = parseModelOutput(
    await callGemini({
      model: MODEL,
      // With the response schema first, then plain JSON mode, then no JSON mode: the prompt still
      // asks for JSON and the reply is validated either way.
      bodies: [
        geminiRequestBody(body, 'schema'),
        geminiRequestBody(body, 'json'),
        geminiRequestBody(body, 'text'),
      ],
      messages: {
        notConfigured: 'Receipt scanning is not set up yet.',
        failed: 'The AI service could not read the receipt.',
      },
    }),
  );
  if (!parsed.isReceipt || parsed.items.length === 0) {
    return json(200, {
      receiptId: receipt.data.id,
      purchasedOn: body.purchasedOn,
      items: [],
      isReceipt: parsed.isReceipt,
    });
  }

  // --- Fill gaps from USDA FoodKeeper ----------------------------------------------------
  const matches = await Promise.all(
    parsed.items.map(async (line) => {
      if (!needsFallback(line)) return null;
      const { data } = await userClient.rpc('search_shelf_life', {
        query: line.name,
        storage_filter: line.storage,
        max_results: 3,
      });
      return bestShelfLife((data ?? []) as ShelfLifeRow[]);
    }),
  );
  const items = parsed.items.map((line, i) => toSuggestion(line, body.purchasedOn, matches[i]));

  await admin.from('receipts').update({ item_count: items.length }).eq('id', receipt.data.id);

  return json(200, {
    receiptId: receipt.data.id,
    purchasedOn: body.purchasedOn,
    items,
    isReceipt: true,
  });
});
