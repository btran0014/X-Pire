/**
 * Scanning a receipt: photo → parse-receipt (faked, so no Gemini call) → review → items saved.
 * The camera and image tools are native, so they're replaced with small fakes here.
 */
import { describe, expect, jest } from '@jest/globals';

import type { ScanResult, ScannedItem } from '@/features/scan/api';
import { inDays, item, today } from '@/test-utils/fixtures';
import { appTest, fakeBackend, fireEvent, renderApp, screen } from '@/test-utils/render-app';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use import
jest.mock('@/lib/supabase', () => require('@/test-utils/fake-supabase').fakeSupabaseModule());

jest.mock('expo-image-picker', () => {
  const photo = {
    canceled: false,
    assets: [{ uri: 'file:///receipt.jpg', width: 1200, height: 3000 }],
  };
  return {
    requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
    launchCameraAsync: jest.fn(async () => photo),
    launchImageLibraryAsync: jest.fn(async () => photo),
    MediaTypeOptions: { Images: 'Images' },
  };
});

jest.mock('expo-image-manipulator', () => {
  const saved = { uri: 'file:///small.jpg', width: 640, height: 1600, base64: 'ZmFrZQ==' };
  const context = {
    resize: jest.fn(() => context),
    renderAsync: jest.fn(async () => ({ saveAsync: jest.fn(async () => saved) })),
  };
  return {
    ImageManipulator: { manipulate: jest.fn(() => context) },
    SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  };
});

const line = (name: string, days: number, extra: Partial<ScannedItem> = {}): ScannedItem => ({
  name,
  quantity: 1,
  storage: 'fridge',
  expiresOn: inDays(days),
  expirySource: 'foodkeeper',
  confidence: 0.9,
  note: null,
  brand: null,
  size: null,
  barcode: null,
  emoji: null,
  ...extra,
});

function receiptReturns(result: Partial<ScanResult>) {
  fakeBackend().functions['parse-receipt'] = async () => ({
    receiptId: 'receipt-1',
    purchasedOn: today(),
    isReceipt: true,
    items: [],
    ...result,
  });
}

async function scanFromLibrary() {
  await renderApp('/scan');
  await fireEvent.press(await screen.findByRole('button', { name: /Choose from photos/ }));
}

describe('Scan a receipt', () => {
  appTest('reads the receipt, shows each line, and saves the ticked ones', async () => {
    receiptReturns({ items: [line('Milk', 7), line('Spinach', 5)] });
    await scanFromLibrary();

    expect(await screen.findByText('2 lines found')).toBeOnTheScreen();
    expect(fakeBackend().calls.find((c) => c.name === 'functions.parse-receipt')?.args).toEqual({
      image: 'ZmFrZQ==',
      mimeType: 'image/jpeg',
      purchasedOn: today(),
    });

    await fireEvent.press(screen.getByRole('button', { name: /Add 2 items/ }));

    expect(await screen.findByText('2 items · 2 need you this week')).toBeOnTheScreen();
    const insert = fakeBackend().calls.find((c) => c.name === 'items.insert');
    const rows = (insert?.args as { payload: Record<string, unknown>[] }).payload;
    expect(rows.map((r) => [r.name, r.expires_on, r.receipt_id])).toEqual([
      ['Milk', inDays(7), 'receipt-1'],
      ['Spinach', inDays(5), 'receipt-1'],
    ]);
  });

  appTest('unticking a line leaves it out', async () => {
    receiptReturns({ items: [line('Milk', 7), line('Paper towels', 365)] });
    await scanFromLibrary();
    await screen.findByText('2 lines found');

    await fireEvent.press(screen.getByLabelText('Add Paper towels'));
    await fireEvent.press(screen.getByRole('button', { name: /Add 1 item$/ }));

    await screen.findByText(/^1 item/);
    const insert = fakeBackend().calls.find((c) => c.name === 'items.insert');
    const rows = (insert?.args as { payload: Record<string, unknown>[] }).payload;
    expect(rows.map((r) => r.name)).toEqual(['Milk']);
  });

  appTest('a printed barcode names the product once, then the name is the user’s', async () => {
    const barcode = '0049000028911';
    fakeBackend().seedItems([
      item('Diet Coke', 5, { barcode, brand: 'Coca-Cola', status: 'consumed' }),
    ]);
    receiptReturns({ items: [line('DT COKE', 90, { barcode })] });
    await scanFromLibrary();
    expect(await screen.findByDisplayValue('Coca-Cola Diet Coke')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Item name'), 'Party drinks');
    // The list unmounts a card that scrolls away and mounts it again on the way back.
    const list = screen.getByTestId('review-list');
    const { data } = list.props as { data: unknown[] };
    expect(data).toEqual([expect.objectContaining({ name: 'Party drinks', productApplied: true })]);
  });

  appTest('says so when the photo is not a receipt', async () => {
    receiptReturns({ isReceipt: false });
    await scanFromLibrary();

    expect(
      await screen.findByText(
        "That doesn't look like a grocery receipt. Try a clearer, flatter photo.",
      ),
    ).toBeOnTheScreen();
  });

  appTest('says so when a receipt has no food on it', async () => {
    receiptReturns({ isReceipt: true, items: [] });
    await scanFromLibrary();

    expect(await screen.findByText('No food or drink found on this receipt.')).toBeOnTheScreen();
  });

  appTest('explains a network failure', async () => {
    receiptReturns({ items: [line('Milk', 7)] });
    fakeBackend().failNext('functions.parse-receipt');
    await scanFromLibrary();

    expect(
      await screen.findByText("Can't reach the server. Check your connection and try again."),
    ).toBeOnTheScreen();
  });
});
