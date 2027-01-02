import { describe, expect, it } from '@jest/globals';

import { addDays, geminiText, RequestError } from '../../_shared/logic';
import {
  bestShelfLife,
  geminiRequestBody,
  MAX_IMAGE_BASE64_CHARS,
  parseModelOutput,
  RESPONSE_SCHEMA,
  stripHedge,
  toSuggestion,
  validateRequest,
  type ParsedLine,
} from '../logic';

const PURCHASED = '2026-11-28';
const valid = { image: 'aGVsbG8=', mimeType: 'image/jpeg', purchasedOn: PURCHASED };

function errorOf(fn: () => unknown): RequestError {
  try {
    fn();
  } catch (e) {
    return e as RequestError;
  }
  throw new Error('expected an error');
}

describe('validateRequest', () => {
  it('accepts a valid body', () => {
    expect(validateRequest(valid)).toEqual(valid);
  });

  it.each([
    [null, 400],
    [{ ...valid, image: '' }, 400],
    [{ ...valid, image: 'not base64!!' }, 400],
    [{ ...valid, image: 'A'.repeat(MAX_IMAGE_BASE64_CHARS + 1) }, 413],
    [{ ...valid, mimeType: 'image/gif' }, 400],
    [{ ...valid, purchasedOn: '2026-02-30' }, 400],
    [{ ...valid, purchasedOn: 'today' }, 400],
  ])('rejects %#', (body, status) => {
    expect(errorOf(() => validateRequest(body)).status).toBe(status);
  });
});

describe('addDays', () => {
  it('crosses month and year ends', () => {
    expect(addDays('2026-11-28', 7)).toBe('2026-12-05');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('geminiRequestBody / geminiText', () => {
  it('sends the image before the prompt and toggles JSON mode', () => {
    const withJson = geminiRequestBody(valid as never, 'json');
    expect(withJson.contents[0]?.parts[0]).toEqual({
      inline_data: { mime_type: 'image/jpeg', data: 'aGVsbG8=' },
    });
    expect(withJson).toHaveProperty('generationConfig.responseMimeType', 'application/json');
    expect(withJson).not.toHaveProperty('generationConfig.responseJsonSchema');
    expect(geminiRequestBody(valid as never, 'text')).not.toHaveProperty('generationConfig');
    expect(geminiRequestBody(valid as never, 'schema')).toHaveProperty(
      'generationConfig.responseJsonSchema',
      RESPONSE_SCHEMA,
    );
  });

  it('reads candidate text', () => {
    expect(
      geminiText({ candidates: [{ content: { parts: [{ text: '{"a"' }, { text: ':1}' }] } }] }),
    ).toBe('{"a":1}');
    expect(() => geminiText({})).toThrow(RequestError);
  });
});

describe('parseModelOutput', () => {
  it('parses, cleans and clamps items', () => {
    const text =
      '```json\n' +
      JSON.stringify({
        is_receipt: true,
        items: [
          {
            name: '  2% milk,   1 gallon ',
            quantity: 2,
            storage: 'fridge',
            shelf_life_days: 7,
            confidence: 0.9,
            brand: 'Great Value',
            packaged: true,
            size: ' 1  gal ',
            upc: '04900002891',
            emoji: '🥛',
          },
          { name: 'Peas', quantity: '3', storage: 'garage', shelf_life_days: 99999, confidence: 4 },
          { name: '', quantity: 1 },
          'junk',
          {
            name: 'Bread',
            quantity: -5,
            shelf_life_days: null,
            upc: '1234',
            emoji: 'bread',
            brand: 'null',
          },
        ],
      }) +
      '\n```';
    expect(parseModelOutput(text)).toEqual({
      isReceipt: true,
      items: [
        {
          name: '2% milk, 1 gallon',
          quantity: 2,
          storage: 'fridge',
          shelfLifeDays: 7,
          confidence: 0.9,
          brand: 'Great Value',
          size: '1 gal',
          barcode: '0049000028911',
          emoji: '🥛',
          doubt: null,
          packaged: true,
        },
        {
          name: 'Peas',
          quantity: 3,
          storage: 'fridge',
          shelfLifeDays: 3650,
          confidence: 1,
          brand: null,
          size: null,
          barcode: null,
          emoji: null,
          doubt: null,
          packaged: null,
        },
        {
          name: 'Bread',
          quantity: 1,
          storage: 'fridge',
          shelfLifeDays: null,
          confidence: 0,
          brand: null,
          size: null,
          barcode: null,
          emoji: null,
          doubt: null,
          packaged: null,
        },
      ],
    });
  });

  it('keeps whether a line is a packaged product', () => {
    const text = JSON.stringify({
      items: [
        { name: 'Pepsi cola', packaged: true, quantity: 1, storage: 'pantry', confidence: 0.9 },
        { name: 'Bananas', packaged: false, quantity: 1, storage: 'pantry', confidence: 0.9 },
        { name: 'Bread', packaged: 'yes', quantity: 1, storage: 'pantry', confidence: 0.9 },
      ],
    });
    expect(parseModelOutput(text).items.map((i) => i.packaged)).toEqual([true, false, null]);
  });

  it('drops lines the model marks as not food', () => {
    const text = JSON.stringify({
      is_receipt: true,
      items: [
        { name: 'Milk', is_food: true, quantity: 1, storage: 'fridge', confidence: 0.9 },
        { name: 'Dish soap', is_food: false, quantity: 1, storage: 'pantry', confidence: 0.9 },
      ],
    });
    expect(parseModelOutput(text).items.map((i) => i.name)).toEqual(['Milk']);
  });

  it('keeps a doubt, caps confidence and drops a non-food emoji', () => {
    const text = JSON.stringify({
      items: [
        {
          name: 'Batiste',
          is_food: true,
          doubt: 'Brand also makes dry shampoo',
          quantity: 1,
          storage: 'pantry',
          shelf_life_days: 365,
          confidence: 0.8,
          emoji: '🗿',
        },
      ],
    });
    expect(parseModelOutput(text).items[0]).toMatchObject({
      name: 'Batiste',
      doubt: 'Brand also makes dry shampoo',
      confidence: 0.2,
      emoji: null,
    });
  });

  it('takes the model thinking aloud out of a name (issue #25)', () => {
    const text = JSON.stringify({
      items: [
        {
          name: 'Batiste (Dry Shampoo / Food Item unclear, likely non-food but matching text)',
          quantity: 1,
          storage: 'pantry',
          shelf_life_days: 365,
          confidence: 0.7,
          emoji: '🧴',
        },
      ],
    });
    expect(parseModelOutput(text).items[0]).toMatchObject({
      name: 'Batiste',
      doubt: 'Check the name and whether this is food.',
      confidence: 0.2,
      emoji: null,
    });
  });

  it('reports a non-receipt', () => {
    expect(parseModelOutput('{"is_receipt": false, "items": []}')).toEqual({
      isReceipt: false,
      items: [],
    });
  });

  it('rejects non-JSON replies', () => {
    expect(errorOf(() => parseModelOutput('Sure! Here are the items...')).code).toBe(
      'ai_bad_response',
    );
  });
});

describe('stripHedge', () => {
  it.each([
    ['Milk (2%)', 'Milk (2%)', false],
    ['Coca-Cola Classic', 'Coca-Cola Classic', false],
    ['Coriander/Cilantro', 'Coriander/Cilantro', false],
    ['Batiste - unclear, likely non-food', 'Batiste', true],
    ['Organic item [maybe hummus]', 'Organic item', true],
    ['Hummus?', 'Hummus', true],
    ['Possibly hummus', 'Possibly hummus', true],
  ])('%s', (raw, name, hedged) => {
    expect(stripHedge(raw)).toEqual({ name, hedged });
  });
});

describe('toSuggestion', () => {
  const line = (over: Partial<ParsedLine>): ParsedLine => ({
    name: 'Chicken breast',
    quantity: 1,
    storage: 'fridge',
    shelfLifeDays: 2,
    confidence: 0.9,
    brand: 'Perdue',
    size: null,
    barcode: null,
    emoji: '🍗',
    doubt: null,
    packaged: false,
    ...over,
  });
  const usda = {
    name: 'Chicken parts',
    subtitle: 'breast halves, boneless',
    min_days: 1,
    max_days: 2,
    tips: null,
  };

  it('uses a confident AI estimate as is', () => {
    expect(toSuggestion(line({}), PURCHASED, usda)).toMatchObject({
      expiresOn: '2026-11-30',
      expirySource: 'ai',
      note: null,
      brand: 'Perdue',
      emoji: '🍗',
    });
  });

  it('prefers USDA when the AI is unsure', () => {
    expect(toSuggestion(line({ confidence: 0.3 }), PURCHASED, usda)).toMatchObject({
      expiresOn: '2026-11-29',
      expirySource: 'foodkeeper',
      note: 'USDA FoodKeeper: Chicken parts (breast halves, boneless)',
    });
  });

  it('keeps a low-confidence AI date with a warning when USDA has nothing', () => {
    expect(toSuggestion(line({ confidence: 0.3 }), PURCHASED, null)).toMatchObject({
      expiresOn: '2026-11-30',
      expirySource: 'ai',
      note: 'Low-confidence estimate. Check the date.',
    });
  });

  it('leaves the date empty with USDA advice when there is no number at all', () => {
    const milk = {
      name: 'Milk',
      subtitle: null,
      min_days: null,
      max_days: null,
      tips: 'Use the use-by date on the package.',
    };
    expect(toSuggestion(line({ shelfLifeDays: null }), PURCHASED, milk)).toMatchObject({
      expiresOn: null,
      expirySource: 'manual',
      note: 'Use the use-by date on the package.',
    });
  });
});

describe('bestShelfLife', () => {
  const food = (name: string, min_days: number | null) => ({
    name,
    subtitle: null,
    min_days,
    max_days: min_days,
    tips: null,
  });

  it('prefers a row with a date, but only for the same food', () => {
    const [plain, lactoseFree] = [food('Milk', null), food('Milk', 7)];
    expect(bestShelfLife([plain, lactoseFree])).toBe(lactoseFree);

    const bananas = food('Bananas', null);
    expect(bestShelfLife([bananas, food('Muffin', 3)])).toBe(bananas);
  });

  it('is null when nothing matched', () => {
    expect(bestShelfLife([])).toBeNull();
  });
});
