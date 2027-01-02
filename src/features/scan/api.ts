import type { IsoDate } from '@/lib/dates';
import { callFunction } from '@/lib/functions';

import type { ExpirySource, StorageLocation } from '../items/types';
import type { ReceiptImage } from './image';

/** One line the server read from the receipt (mirrors supabase/functions/parse-receipt/logic.ts). */
export type ScannedItem = {
  name: string;
  quantity: number;
  storage: StorageLocation;
  expiresOn: IsoDate | null;
  expirySource: ExpirySource;
  confidence: number;
  note: string | null;
  brand: string | null;
  size: string | null;
  barcode: string | null;
  emoji: string | null;
  /** Why the AI isn't sure about this line. Older server versions leave it out. */
  doubt?: string | null;
  /** True for a branded, packaged product; false for loose produce, deli or bakery. Older server versions leave it out. */
  packaged?: boolean | null;
};

export type ScanResult = {
  receiptId: string;
  purchasedOn: IsoDate;
  isReceipt: boolean;
  items: ScannedItem[];
};

export function parseReceipt(image: ReceiptImage, purchasedOn: IsoDate): Promise<ScanResult> {
  return callFunction<ScanResult>(
    'parse-receipt',
    { image: image.base64, mimeType: image.mimeType, purchasedOn },
    'Could not read the receipt.',
  );
}
