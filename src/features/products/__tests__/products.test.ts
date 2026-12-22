import { describe, expect, it } from '@jest/globals';

import {
  expandUpcE,
  gs1CheckDigit,
  hasValidCheckDigit,
  normalizeBarcode,
  scannedBarcode,
} from '../barcode';
import { FOOD_EMOJI as SERVER_FOOD_EMOJI } from '../../../../supabase/functions/parse-receipt/logic';
import { cleanEmoji, DEFAULT_EMOJI, emojiFor, FOOD_EMOJI, foodEmoji, pickEmoji } from '../emoji';
import { cleanBrand, makeThrottle, productItemName, toProduct } from '../openfoodfacts';

describe('barcodes', () => {
  it('computes GS1 check digits', () => {
    expect(gs1CheckDigit('301762042200')).toBe(3); // Nutella EAN-13
    expect(gs1CheckDigit('04900002891')).toBe(1); // Diet Coke UPC-A
  });

  it('normalizes scanned and printed codes', () => {
    expect(normalizeBarcode('3017620422003')).toBe('3017620422003');
    expect(normalizeBarcode('049000028911')).toBe('0049000028911'); // UPC-A -> EAN-13
    expect(normalizeBarcode('04900002891')).toBe('0049000028911'); // receipt dropped the check digit
    expect(normalizeBarcode(' 0 49000 02891 1 ')).toBe('0049000028911');
    expect(normalizeBarcode('301762042200')).toBe('3017620422003'); // EAN-13 printed without check digit
  });

  it('expands the short UPC-E barcodes on small packs', () => {
    expect(expandUpcE('04252614')).toBe('042100005264');
    expect(expandUpcE('01234531')).toBe('012300000451');
    expect(expandUpcE('01234543')).toBe('012340000053');
    expect(expandUpcE('01234565')).toBe('012345000065');
    expect(expandUpcE('21234565')).toBeNull(); // UPC-E starts with 0 or 1
    expect(scannedBarcode({ type: 'upc_e', data: '04252614' })).toBe('0042100005264');
    expect(scannedBarcode({ type: 'upc_e', data: '04252615' })).toBeNull(); // misread
    expect(scannedBarcode({ type: 'ean13', data: '3017620422003' })).toBe('3017620422003');
    expect(scannedBarcode({ type: 'qr', data: 'https://example.com' })).toBeNull();
  });

  it('rejects junk and wrong check digits', () => {
    expect(normalizeBarcode('3017620422004')).toBeNull();
    expect(normalizeBarcode('12345')).toBeNull();
    expect(normalizeBarcode('')).toBeNull();
    expect(normalizeBarcode(null)).toBeNull();
    expect(hasValidCheckDigit('abc')).toBe(false);
  });
});

describe('Open Food Facts normalization', () => {
  it('cleans brand formats from both APIs', () => {
    expect(cleanBrand('Ferrero, Nutella')).toBe('Ferrero');
    expect(cleanBrand(['xx:hy-vee-inc'])).toBe('Hy Vee Inc');
    expect(cleanBrand(['chobani'])).toBe('Chobani');
    expect(cleanBrand('McCain')).toBe('McCain');
    expect(cleanBrand("kellogg's")).toBe("Kellogg's");
    expect(cleanBrand('nestlé')).toBe('Nestlé');
    expect(cleanBrand('ben & jerry’s')).toBe('Ben & Jerry’s');
    expect(cleanBrand('coca-cola')).toBe('Coca-Cola');
    expect(cleanBrand(undefined)).toBeNull();
  });

  it('turns API records into products and drops unusable ones', () => {
    expect(
      toProduct({
        code: '0049000028911',
        product_name: 'Diet Coke Soft Drink',
        brands: 'Coca-Cola',
        quantity: '144 fl oz',
        image_front_small_url:
          'https://images.openfoodfacts.org/images/products/004/900/002/8911/front_en.24.200.jpg',
      }),
    ).toEqual({
      barcode: '0049000028911',
      name: 'Diet Coke Soft Drink',
      brand: 'Coca-Cola',
      size: '144 fl oz',
      imageUrl:
        'https://images.openfoodfacts.org/images/products/004/900/002/8911/front_en.24.200.jpg',
    });
    expect(toProduct({ code: '0049000028911' })).toBeNull(); // no name
    expect(toProduct({ code: 'nope', product_name: 'x' })).toBeNull();
    expect(
      toProduct({
        code: '3017620422003',
        product_name: 'Nutella',
        image_front_small_url: 'https://evil.example/x.jpg',
      })?.imageUrl,
    ).toBeNull();
  });

  it('builds item names without repeating the brand', () => {
    const base = { barcode: '1', size: null, imageUrl: null };
    expect(productItemName({ ...base, name: 'Greek Yogurt Nonfat Plain', brand: 'Chobani' })).toBe(
      'Chobani Greek Yogurt Nonfat Plain',
    );
    expect(productItemName({ ...base, name: 'Coca-Cola Classic', brand: 'Coca-Cola' })).toBe(
      'Coca-Cola Classic',
    );
  });
});

describe('emoji', () => {
  it.each([
    ['2% milk, 1 gallon', '🥛'],
    ['Boneless skinless chicken breast', '🍗'],
    ['Baby spinach, 5 oz', '🥬'],
    ['Frozen peas, 12 oz', '🫘'],
    ['Frozen pizza', '🍕'],
    ['Ice cubes', '🧊'],
    ['Large eggs, 12 count', '🥚'],
    ['Eggplant', '🍆'],
    // Issue #23: names the AI gave the wrong emoji
    ['Pita crackers sea salt', '🍘'],
    ['Frozen Mixed Fruit', '🍇'],
    ['Mixed Vegetables', '🥦'],
    ['Pepsi Cola', '🥤'],
    ['Raspberry', '🍓'],
    ['Pot Pie', '🥧'],
    ['French Onion Soup', '🍲'],
    // Names the AI got right that the rules must not get wrong
    ['Lactose-free cream cheese', '🧀'],
    ['Sweet potato', '🍠'],
    ['Everything bagels', '🥯'],
    ['Coriander/Cilantro', '🌿'],
    ['Chocolate milk', '🥛'],
    ['Organic herbal chamomile tea', '🍵'],
    ['Ginger ale', '🥤'],
    ['Green onions, 1 bunch', '🧅'],
    ['Toasted almonds', '🥜'],
    ['Hamburger buns', '🍞'],
    ['Dinner rolls', '🍞'],
    ['Rolled oats', '🥣'],
    ['Spinach wraps', '🫓'],
    ['Mystery item', DEFAULT_EMOJI],
  ])('%s -> %s', (name, emoji) => {
    expect(emojiFor(name)).toBe(emoji);
  });

  it('prefers the name rules, then a food emoji from the AI, then the plate', () => {
    expect(pickEmoji('Pita crackers sea salt', '🍺')).toBe('🍘');
    expect(pickEmoji('Aussie Bites', '🍪')).toBe('🍪');
    expect(pickEmoji('Aussie Bites', '🗿')).toBe(DEFAULT_EMOJI);
    expect(pickEmoji('Aussie Bites', null)).toBe(DEFAULT_EMOJI);
  });

  it('accepts only food and drink emoji from the AI, with or without the variation mark', () => {
    expect(foodEmoji('🥛')).toBe('🥛');
    expect(foodEmoji('🍽')).toBe('🍽️');
    expect(foodEmoji('🗿')).toBeNull();
    expect(foodEmoji('🧴')).toBeNull();
    expect(foodEmoji('milk')).toBeNull();
  });

  it('uses the same food emoji list as the receipt reader', () => {
    expect(FOOD_EMOJI).toEqual(SERVER_FOOD_EMOJI);
  });

  it('only accepts real emoji from the model', () => {
    expect(cleanEmoji('🥛')).toBe('🥛');
    expect(cleanEmoji('🍽️')).toBe('🍽️');
    expect(cleanEmoji('milk')).toBeNull();
    expect(cleanEmoji('🥛 milk')).toBeNull();
    expect(cleanEmoji(42)).toBeNull();
  });
});

describe('makeThrottle', () => {
  it('runs tasks in order, at least the gap apart, even when called in a burst', async () => {
    const throttled = makeThrottle(40);
    const started: number[] = [];
    const t0 = Date.now();
    const results = await Promise.all(
      [1, 2, 3].map((n) =>
        throttled(async () => {
          started.push(Date.now() - t0);
          return n;
        }),
      ),
    );
    expect(results).toEqual([1, 2, 3]);
    expect(started[0]).toBeLessThan(30); // first one runs immediately
    expect(started[1]! - started[0]!).toBeGreaterThanOrEqual(35);
    expect(started[2]! - started[1]!).toBeGreaterThanOrEqual(35);
  });

  it('keeps going after a failed task', async () => {
    const throttled = makeThrottle(1);
    await expect(throttled(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(throttled(async () => 'ok')).resolves.toBe('ok');
  });
});
