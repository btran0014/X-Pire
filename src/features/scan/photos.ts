/**
 * Finding photos for receipt lines that have no printed barcode (issue #24). Packaged items
 * are looked up on Open Food Facts by brand and name, and a photo is only used when the top
 * result clearly matches. Loose produce keeps its emoji.
 */
import { ruleEmoji } from '../products/emoji';
import { OFF_IMAGE_PREFIX, type Product } from '../products/openfoodfacts';
import type { ReviewRow } from './review';

/** At most this many automatic searches per receipt (each waits ~6.5 s for the rate limit). */
export const MAX_PHOTO_SEARCHES = 12;

/** Share of the line's name words a product must contain to count as a match. */
const NAME_MATCH = 0.6;

// Emoji the local rules give loose produce, which has no packaging photo worth finding.
// prettier-ignore
const LOOSE_EMOJI = new Set([
  '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍',
  '🥥', '🥝', '🍅', '🍆', '🥑', '🫛', '🥦', '🥬', '🥒', '🌶️', '🫑', '🌽', '🥕', '🧄', '🧅',
  '🥔', '🍠', '🫚', '🌿', '🍄',
]);

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'the',
  'of',
  'with',
  'in',
  'for',
  'de',
  'et',
  'la',
  'le',
  'oz',
  'fl',
  'ml',
  'l',
  'g',
  'kg',
  'lb',
  'lbs',
  'gal',
  'gallon',
  'ct',
  'count',
  'pk',
  'pack',
]);

/** Lowercase words without accents, units, numbers or filler, with a simple plural trim. */
export function matchWords(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w) && !/^\d+$/.test(w))
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

/**
 * Whether a line is worth an automatic photo search: ticked, no photo or barcode yet, and a
 * packaged product. When the server didn't say, loose produce (by its emoji) is skipped.
 */
export function wantsPhoto(row: ReviewRow): boolean {
  if (!row.include || row.imageUrl || row.barcode) return false;
  if (matchWords(row.name).length === 0) return false;
  if (row.packaged !== null) return row.packaged;
  const emoji = ruleEmoji(row.name);
  return !emoji || !LOOSE_EMOJI.has(emoji);
}

export function photoCandidates(rows: readonly ReviewRow[]): ReviewRow[] {
  return rows.filter(wantsPhoto).slice(0, MAX_PHOTO_SEARCHES);
}

/** "Pepsi" + "Cola, 2 L (diet)" -> "Pepsi Cola": brand and name without size or notes. */
export function photoQuery(row: Pick<ReviewRow, 'name' | 'brand'>): string {
  const name = row.name.replace(/\([^)]*\)/g, ' ').split(',')[0]!;
  const brand = row.brand && !name.toLowerCase().includes(row.brand.toLowerCase()) ? row.brand : '';
  return `${brand} ${name}`.replace(/\s+/g, ' ').trim();
}

/**
 * The first product with a photo that clearly is this line: every brand word appears in the
 * product's brand or name, and most of the line's name words do too. Null when none is sure.
 */
export function pickPhotoMatch(
  row: Pick<ReviewRow, 'name' | 'brand'>,
  products: readonly Product[],
): Product | null {
  const nameWords = matchWords(row.name.replace(/\([^)]*\)/g, ' ').split(',')[0]!);
  const brandWords = matchWords(row.brand ?? '');
  if (nameWords.length === 0) return null;
  for (const product of products) {
    if (!product.imageUrl?.startsWith(OFF_IMAGE_PREFIX)) continue;
    const words = new Set(matchWords(`${product.brand ?? ''} ${product.name}`));
    if (!brandWords.every((w) => words.has(w))) continue;
    const hits = nameWords.filter((w) => words.has(w)).length;
    if (hits / nameWords.length >= NAME_MATCH) return product;
  }
  return null;
}

/**
 * Puts a found photo on a row, unless the user has changed that row since the search started
 * (renamed it, or picked or cleared a product).
 */
export function withAutoPhoto(
  rows: readonly ReviewRow[],
  key: string,
  name: string,
  imageUrl: string,
  guess: boolean,
): ReviewRow[] {
  return rows.map((row) =>
    row.key === key && row.name === name && !row.imageUrl && !row.barcode
      ? { ...row, imageUrl, photoGuess: guess }
      : row,
  );
}
