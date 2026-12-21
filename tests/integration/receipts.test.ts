/**
 * Receipt scanning end to end on the backend: the app's parseReceipt → the real
 * parse-receipt edge function → a fake Gemini (no paid calls) → USDA FoodKeeper fallback.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';

import { parseReceipt, ScanError } from '@/features/scan/api';
import { todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

import { admin, isoDaysFrom, newAppGuest } from './helpers';
import { scenarioImage, startMockGemini, type MockGemini, type Scenario } from './mock-gemini';

const today = todayIso();
let gemini: MockGemini;
let me: string;

const scan = (scenario: Scenario) =>
  parseReceipt({ base64: scenarioImage(scenario), mimeType: 'image/jpeg' }, today);

beforeAll(async () => {
  gemini = await startMockGemini();
});
afterAll(async () => {
  await gemini.close();
  await supabase.auth.signOut();
});
beforeEach(async () => {
  // A fresh guest per test, so the per-user scan limit doesn't carry over.
  me = await newAppGuest();
  gemini.requests.length = 0;
});

describe('parse-receipt', () => {
  it('reads a receipt and fills gaps from USDA FoodKeeper', async () => {
    const result = await scan('receipt');

    expect(result.isReceipt).toBe(true);
    expect(result.purchasedOn).toBe(today);
    // The blank line from the model is dropped.
    expect(result.items.map((i) => i.name)).toEqual(['2% milk, 1 gallon', 'Spinach']);
    expect(result.items[0]).toMatchObject({
      expiresOn: isoDaysFrom(today, 7),
      expirySource: 'ai',
      brand: 'Great Value',
      size: '1 gal',
    });
    // The model wasn't sure about the spinach, so the date comes from FoodKeeper instead.
    expect(result.items[1]).toMatchObject({ quantity: 2, expirySource: 'foodkeeper' });
    expect(result.items[1].note).toMatch(/^USDA FoodKeeper: /);

    // The scan is recorded against this guest, and the photo goes to Gemini with the key.
    const receipt = await admin
      .from('receipts')
      .select('user_id, item_count')
      .eq('id', result.receiptId)
      .single();
    expect(receipt.data).toEqual({ user_id: me, item_count: 2 });
    expect(gemini.requests).toHaveLength(1);
    expect(gemini.requests[0].path).toMatch(/:generateContent$/);
    expect(gemini.requests[0].apiKey).toBe('fake-key-for-local-tests');
  });

  // Known gap: search_shelf_life matches the whole name, so a multi-word name like
  // "Baby spinach" finds nothing even though "spinach" is a FoodKeeper keyword. This test
  // passes while the gap exists and will fail (as a reminder to flip it) once it's fixed.
  it.failing('finds FoodKeeper dates for multi-word names like "Baby spinach"', async () => {
    const result = await scan('long-names');
    expect(result.items[0].expirySource).toBe('foodkeeper');
  });

  it('tells the app when the photo is not a receipt', async () => {
    const result = await scan('not-receipt');
    expect(result).toMatchObject({ isReceipt: false, items: [] });
  });

  it('retries without JSON mode when Gemini rejects it', async () => {
    const result = await scan('json-mode-rejected');
    expect(result.items).toHaveLength(2);
    // Steps down through the output modes until one is accepted; the last try has no JSON mode.
    expect(gemini.requests.length).toBeGreaterThanOrEqual(2);
    expect(gemini.requests.at(-1)?.body.generationConfig?.responseMimeType).toBeUndefined();
  });

  it('turns an unreadable AI reply into a clear error', async () => {
    await expect(scan('garbage')).rejects.toMatchObject({ code: 'ai_bad_response' });
  });

  it('retries when Gemini is overloaded, then says it is busy', async () => {
    const error = await scan('busy').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ScanError);
    expect(error).toMatchObject({
      code: 'ai_busy',
      message: 'The AI service is busy. Try again in a minute.',
    });
    expect(gemini.requests).toHaveLength(3);
  });

  it('rejects a bad request before calling Gemini', async () => {
    await expect(
      parseReceipt({ base64: 'not base64!!', mimeType: 'image/jpeg' }, today),
    ).rejects.toMatchObject({ code: 'bad_request' });
    expect(gemini.requests).toHaveLength(0);
  });

  it('refuses callers who are not signed in', async () => {
    await supabase.auth.signOut();
    await expect(scan('receipt')).rejects.toMatchObject({ code: 'unauthorized' });
    expect(gemini.requests).toHaveLength(0);
  });

  it('limits how many scans one guest can make per hour', async () => {
    // tests/integration/functions.env sets the limit to 4 for these tests.
    for (let i = 0; i < 4; i++) await scan('not-receipt');
    await expect(scan('not-receipt')).rejects.toMatchObject({ code: 'rate_limited' });
    expect(gemini.requests).toHaveLength(4);
  });
});
