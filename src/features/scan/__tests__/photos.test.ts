import { describe, expect, it } from '@jest/globals';

import type { Product } from '../../products/openfoodfacts';
import {
  MAX_PHOTO_SEARCHES,
  matchWords,
  photoCandidates,
  photoQuery,
  pickPhotoMatch,
  wantsPhoto,
  withAutoPhoto,
} from '../photos';
import type { ReviewRow } from '../review';

function row(over: Partial<ReviewRow>): ReviewRow {
  return {
    key: over.name ?? 'k',
    include: true,
    name: 'Thing',
    quantity: 1,
    storage: 'pantry',
    expiresOn: '2026-12-20',
    expirySource: 'ai',
    confidence: 0.9,
    note: null,
    brand: null,
    barcode: null,
    imageUrl: null,
    emoji: null,
    doubt: null,
    packaged: null,
    photoGuess: false,
    productApplied: false,
    ...over,
  };
}

const IMG = 'https://images.openfoodfacts.org/images/products/1.jpg';

function product(over: Partial<Product>): Product {
  return { barcode: '1', name: 'Thing', brand: null, size: null, imageUrl: IMG, ...over };
}

describe('matchWords', () => {
  it('drops sizes, numbers, filler and plurals', () => {
    expect(matchWords('Pita Crackers, Sea Salt 7.3 oz')).toEqual([
      'pita',
      'cracker',
      'sea',
      'salt',
    ]);
    expect(matchWords('Crème Fraîche')).toEqual(['creme', 'fraiche']);
    expect(matchWords('Swiss cheese')).toEqual(['swiss', 'cheese']);
  });
});

describe('wantsPhoto', () => {
  it('follows what the AI said about packaging', () => {
    expect(wantsPhoto(row({ name: 'Pepsi cola', packaged: true }))).toBe(true);
    expect(wantsPhoto(row({ name: 'Sourdough loaf', packaged: false }))).toBe(false);
  });

  it('skips loose produce when the AI said nothing', () => {
    expect(wantsPhoto(row({ name: 'Bananas' }))).toBe(false);
    expect(wantsPhoto(row({ name: 'Raspberries' }))).toBe(false);
    expect(wantsPhoto(row({ name: 'Pita crackers sea salt' }))).toBe(true);
  });

  it('skips unticked rows and rows that already have a photo or barcode', () => {
    expect(wantsPhoto(row({ name: 'Pepsi', packaged: true, include: false }))).toBe(false);
    expect(wantsPhoto(row({ name: 'Pepsi', packaged: true, imageUrl: IMG }))).toBe(false);
    expect(wantsPhoto(row({ name: 'Pepsi', packaged: true, barcode: '0012000001291' }))).toBe(
      false,
    );
  });

  it('caps how many rows are searched', () => {
    const rows = Array.from({ length: 20 }, (_, i) =>
      row({ key: `${i}`, name: `Cereal ${i}`, packaged: true }),
    );
    expect(photoCandidates(rows)).toHaveLength(MAX_PHOTO_SEARCHES);
  });
});

describe('photoQuery', () => {
  it('uses the brand and the name without size or notes', () => {
    expect(photoQuery({ name: 'Cola, 2 L', brand: 'Pepsi' })).toBe('Pepsi Cola');
    expect(photoQuery({ name: 'Pepsi cola (diet)', brand: 'Pepsi' })).toBe('Pepsi cola');
    expect(photoQuery({ name: 'Mixed vegetables', brand: null })).toBe('Mixed vegetables');
  });
});

describe('pickPhotoMatch', () => {
  it('takes the first product that clearly is the line', () => {
    const products = [
      product({ name: 'Diet Coke', brand: 'Coca-Cola', barcode: '1' }),
      product({ name: 'Pepsi Cola', brand: 'Pepsi', barcode: '2' }),
    ];
    expect(pickPhotoMatch({ name: 'Cola', brand: 'Pepsi' }, products)?.barcode).toBe('2');
  });

  it('needs most of the name words', () => {
    const products = [product({ name: 'Sea salt crackers', brand: 'Triscuit' })];
    expect(
      pickPhotoMatch({ name: 'Pita crackers sea salt', brand: null }, products),
    ).not.toBeNull();
    expect(pickPhotoMatch({ name: 'Pita chips', brand: null }, products)).toBeNull();
  });

  it('needs the brand when the line has one', () => {
    const products = [product({ name: 'Frozen mixed fruit', brand: 'Great Value' })];
    expect(
      pickPhotoMatch({ name: 'Frozen mixed fruit', brand: "President's Choice" }, products),
    ).toBeNull();
    expect(
      pickPhotoMatch({ name: 'Frozen mixed fruit', brand: 'Great Value' }, products),
    ).not.toBeNull();
  });

  it('ignores products without an Open Food Facts photo', () => {
    const products = [
      product({ name: 'Pepsi', imageUrl: null }),
      product({ name: 'Pepsi', imageUrl: 'https://example.com/pepsi.jpg' }),
    ];
    expect(pickPhotoMatch({ name: 'Pepsi', brand: null }, products)).toBeNull();
  });
});

describe('withAutoPhoto', () => {
  const rows = [row({ key: 'a', name: 'Pepsi' }), row({ key: 'b', name: 'Bread' })];

  it('puts the photo on the matching row and marks it as a guess', () => {
    const next = withAutoPhoto(rows, 'a', 'Pepsi', IMG, true);
    expect(next[0]).toMatchObject({ imageUrl: IMG, photoGuess: true });
    expect(next[1]).toBe(rows[1]);
  });

  it('leaves a row the user renamed or matched in the meantime', () => {
    expect(withAutoPhoto(rows, 'a', 'Coke', IMG, true)[0]!.imageUrl).toBeNull();
    const picked = [row({ key: 'a', name: 'Pepsi', barcode: '2' })];
    expect(withAutoPhoto(picked, 'a', 'Pepsi', IMG, true)[0]!.imageUrl).toBeNull();
  });
});
