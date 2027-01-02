// Pure helpers used by more than one edge function. No Deno or network APIs here, so this file
// is unit-tested with Jest from the app.

export type StorageLocation = 'fridge' | 'freezer' | 'pantry';

/** An error the app can show: an HTTP status, a code for the app and a message for the person. */
export class RequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date written as yyyy-mm-dd. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Adds whole days to a calendar date (UTC arithmetic on dates only, so no time zone drift). */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type ShelfLifeRow = {
  name: string;
  subtitle: string | null;
  min_days: number | null;
  max_days: number | null;
  tips: string | null;
};

/**
 * The FoodKeeper row to use from a search (best match first). A row with a date is preferred,
 * but only for the same food: bananas have no date, and must not borrow one from muffins.
 */
export function bestShelfLife(rows: readonly ShelfLifeRow[]): ShelfLifeRow | null {
  const top = rows[0];
  if (!top) return null;
  return rows.find((r) => r.name === top.name && r.min_days !== null) ?? top;
}

/** Pulls the model's text out of a generateContent response. */
export function geminiText(response: unknown): string {
  const parts = (response as { candidates?: { content?: { parts?: { text?: unknown }[] } }[] })
    ?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) throw new RequestError(502, 'ai_bad_response', 'Empty AI response.');
  return parts.map((p) => (typeof p.text === 'string' ? p.text : '')).join('');
}
