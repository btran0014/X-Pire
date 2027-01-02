import { describe, expect, it } from '@jest/globals';

import { findAllergen } from '../allergens';
import { forModel, toRecipe } from '../recipes';

const omelette = {
  title: 'Spinach omelette',
  summary: 'Soft and quick.',
  servings: 2,
  minutes: 15,
  difficulty: 'easy',
  ingredients: [
    { name: 'Baby spinach', ref: 'i1', amount: 2, unit: 'cup', note: 'roughly chopped' },
    { name: 'Eggs', ref: 'i2', amount: 4, unit: null, note: null },
    { name: 'Salt', ref: null, amount: null, unit: null, note: 'to taste' },
    { name: 'Chives', ref: null, amount: 1, unit: 'tbsp', note: null },
  ],
  steps: [
    { text: 'Wilt the spinach.', minutes: 1, done_when: 'it has shrunk' },
    { text: 'Add the eggs.', minutes: 3, done_when: null },
  ],
  tips: ['Use a non-stick pan.'],
  swaps: ['No chives? Use spring onion.'],
  safe_temperature: 'Cook eggs to 160°F (71°C).',
};
const context = {
  refs: new Map([
    ['i1', { id: 'spinach-id' }],
    ['i2', { id: 'eggs-id' }],
  ]),
  allergies: [] as string[],
  servings: 3,
};

describe('toRecipe', () => {
  it('links food to the kitchen and sorts the rest into basics and things to buy', () => {
    const recipe = toRecipe(omelette, context)!;
    expect(recipe.ingredients.map((i) => [i.name, i.source, i.itemId])).toEqual([
      ['Baby spinach', 'kitchen', 'spinach-id'],
      ['Eggs', 'kitchen', 'eggs-id'],
      ['Salt', 'basic', null],
      ['Chives', 'buy', null],
    ]);
    expect(recipe.steps[0]).toEqual({
      text: 'Wilt the spinach.',
      minutes: 1,
      doneWhen: 'it has shrunk',
    });
    expect(recipe.warnings).toEqual([]);
  });

  it('never claims food that is not there, whatever ref the model makes up', () => {
    const ham = { name: 'Ham', ref: 'i9', amount: 1, unit: null, note: null };
    const recipe = toRecipe({ ...omelette, ingredients: [ham] }, context)!;
    expect(recipe.ingredients[0]).toMatchObject({ source: 'buy', itemId: null });
  });

  it.each(['Bell pepper', 'Sesame oil', 'Coconut water', 'Garlic salt'])(
    'does not assume everyone has %s',
    (name) => {
      const recipe = toRecipe({ ...omelette, ingredients: [{ name }] }, context)!;
      expect(recipe.ingredients[0]!.source).toBe('buy');
    },
  );

  it('fills in or limits odd values instead of trusting them', () => {
    const recipe = toRecipe(
      {
        ...omelette,
        servings: 0,
        minutes: 'soon',
        difficulty: 'expert',
        ingredients: [{ name: ' **Eggs**\n', ref: 7, amount: -2, unit: 'null', note: '' }, 'junk'],
        steps: [{ text: '1. Cook <b>it</b>', minutes: 99999 }, {}],
        tips: 'none',
      },
      context,
    )!;
    expect(recipe).toMatchObject({ servings: 3, difficulty: 'easy', tips: [] });
    expect(recipe.ingredients).toEqual([
      { name: 'Eggs', amount: null, unit: null, note: null, source: 'buy', itemId: null },
    ]);
    expect(recipe.steps).toEqual([{ text: 'Cook b it /b', minutes: 1440, doneWhen: null }]);
  });

  it.each([
    [null],
    ['a recipe'],
    [{ ...omelette, title: ' ' }],
    [{ ...omelette, steps: [] }],
    [{ ...omelette, ingredients: [] }],
  ])('drops what nobody could cook from (%#)', (entry) => {
    expect(toRecipe(entry, context)).toBeNull();
  });

  it('warns about allergies, and drops tips and swaps that would cause one', () => {
    const recipe = toRecipe(
      { ...omelette, tips: ['Finish with grated cheddar.', 'Serve hot.'] },
      { ...context, allergies: ['Eggs', 'Milk', 'Sesame'] },
    )!;
    expect(recipe.warnings).toEqual([{ allergy: 'Eggs', food: 'eggs' }]);
    expect(recipe.tips).toEqual(['Serve hot.']);
  });

  it('gives the model its own recipe back with the refs of today', () => {
    const recipe = toRecipe(omelette, context)!;
    const again = forModel(recipe, (id) => (id === 'eggs-id' ? 'i1' : null));
    expect(again.ingredients.map((i) => i.ref)).toEqual([null, 'i1', null, null]);
    expect(again.steps).toEqual(omelette.steps);
  });
});

describe('findAllergen', () => {
  it.each([
    ['Peanuts', '2 tbsp satay sauce', 'satay'],
    ['Tree nuts', 'basil pesto', 'pesto'],
    ['Nuts', 'chopped peanuts', 'peanuts'],
    ['Milk', 'crumbled feta', 'feta'],
    ['Milk', 'coconut milk and butter', 'butter'],
    ['Dairy', 'Greek yogurt', 'yogurt'],
    ['Eggs', 'light mayo', 'mayo'],
    ['Wheat', 'soy sauce', 'soy sauce'],
    ['Gluten-free', 'a slice of bread', 'bread'],
    ['Soy', 'white miso', 'miso'],
    ['Fish', 'Worcestershire sauce', 'Worcestershire'],
    ['Shellfish', 'king prawns', 'prawns'],
    ['Sesame', 'hummus', 'hummus'],
    ['Strawberries', 'a strawberry', 'strawberry'],
    ['Kiwi', 'two kiwis', 'kiwis'],
    ['Œuf', 'un œuf battu', 'œuf'],
  ])('%s: finds it in %s', (allergy, text, found) => {
    expect(findAllergen(text, allergy)).toBe(found);
  });

  it.each([
    ['Milk', 'coconut milk, peanut butter and butternut squash'],
    ['Milk', 'dairy-free cheese'],
    ['Eggs', 'eggplant'],
    ['Wheat', 'rice noodles and buckwheat flour'],
    ['Wheat', 'gluten-free bread'],
    ['Tree nuts', 'nutmeg and coconut'],
    ['Shellfish', 'oyster mushrooms'],
    ['Peanuts', 'hazelnuts'],
    ['Kiwi', 'spinach'],
    [' ', 'anything'],
  ])('%s: is not fooled by %s', (allergy, text) => {
    expect(findAllergen(text, allergy)).toBeNull();
  });
});
