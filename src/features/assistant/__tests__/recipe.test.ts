import { describe, expect, it } from '@jest/globals';

import { toRecipe } from '../../../../supabase/functions/kitchen-assistant/recipes';
import type { Item } from '../../items/types';
import {
  formatAmount,
  formatMinutes,
  groupIngredients,
  toSavedRecipes,
  warningText,
} from '../recipe';

/** Through the server's own code, so the two descriptions of a recipe can't drift apart. */
const recipe = toRecipe(
  {
    title: 'Spinach omelette',
    minutes: 15,
    difficulty: 'easy',
    ingredients: [
      { name: 'Spinach', ref: 'i1', amount: 2, unit: 'cup', note: 'chopped' },
      { name: 'Eggs', ref: 'i2', amount: 4 },
      { name: 'Salt' },
      { name: 'Chives' },
    ],
    steps: [{ text: 'Cook.', minutes: 5, done_when: 'set' }, { text: 'Serve.' }],
    tips: ['Serve hot.'],
    safe_temperature: '160°F',
  },
  {
    refs: new Map([
      ['i1', { id: 'spinach' }],
      ['i2', { id: 'eggs' }],
    ]),
    allergies: ['Eggs'],
    servings: 2,
  },
);

describe('toSavedRecipes', () => {
  it('reads what the server saves', () => {
    expect(toSavedRecipes([{ id: 'r1', recipe, cooked_at: null }])).toEqual([
      { id: 'r1', recipe, cookedAt: null },
    ]);
  });

  it('leaves out recipes this version cannot read', () => {
    expect(toSavedRecipes([{ id: 'r1', recipe: { video: 'x' }, cooked_at: null }])).toEqual([]);
  });
});

describe('groupIngredients', () => {
  const [saved] = toSavedRecipes([{ id: 'r1', recipe, cooked_at: null }]);
  const names = (items: Item[] | undefined) => {
    const g = groupIngredients(saved!.recipe, items);
    return [g.kitchen.map((k) => k.ingredient.name), g.basics, g.buy].map((list) =>
      list.map((i) => (typeof i === 'string' ? i : i.name)),
    );
  };

  it('moves food that has been used up since to the shopping', () => {
    const spinach = { id: 'spinach' } as Item;
    expect(names([spinach])).toEqual([['Spinach'], ['Salt'], ['Eggs', 'Chives']]);
  });

  it('believes the recipe when the kitchen could not be loaded', () => {
    expect(names(undefined)).toEqual([['Spinach', 'Eggs'], ['Salt'], ['Chives']]);
  });
});

describe('formatAmount', () => {
  it.each([
    [1, 'cup', 1, '1 cup'],
    [1, 'cup', 1.5, '1½ cups'],
    [1, 'cup', 1 / 3, '⅓ cup'],
    [2, 'cup', 0.99, '2 cups'],
    [0.5, 'tsp', 0.1, '⅛ tsp'],
    [1, 'tbsp', 3, '3 tbsp'],
    [2, 'pinch', 1, '2 pinches'],
    [2, 'slices', 1, '2 slices'],
    [4, null, 0.75, '3'],
    [14, 'oz', 1.5, '21 oz'],
    [125, 'g', 1.5, '190 g'],
    [1.5, 'kg', 1, '1.5 kg'],
    [null, null, 2, null],
  ])('%s %s × %s is %s', (amount, unit, scale, text) => {
    expect(formatAmount({ amount, unit }, scale)).toBe(text);
  });
});

it('names what an allergy warning is about', () => {
  expect(
    warningText([
      { allergy: 'Milk', food: 'feta' },
      { allergy: 'Eggs', food: 'egg' },
    ]),
  ).toBe('May contain milk (feta) and eggs.');
});

it('writes times in hours and minutes', () => {
  expect([5, 60, 80].map(formatMinutes)).toEqual(['5 min', '1 h', '1 h 20 min']);
});
