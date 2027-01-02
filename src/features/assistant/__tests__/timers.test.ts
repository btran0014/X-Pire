import { expect, it } from '@jest/globals';

import { ingredientsInStep, type Ingredient } from '../recipe';
import { formatClock } from '../timers';

it('counts down without showing zero early', () => {
  expect([0, -5000, 1, 1000, 65_000, 3_600_000].map(formatClock)).toEqual([
    '0:00',
    '0:00',
    '0:01',
    '0:01',
    '1:05',
    '1:00:00',
  ]);
});

it('finds the ingredients a step uses', () => {
  const ingredients = [
    'Baby spinach',
    'Cherry tomatoes',
    'Olive oil',
    'Ground beef',
    'Crème fraîche',
  ].map((name) => ({ name }) as Ingredient);
  const used = (text: string) => ingredientsInStep(text, ingredients).map((i) => i.name);
  expect(used('Heat the oil and add each tomato.')).toEqual(['Cherry tomatoes', 'Olive oil']);
  expect(used('Stir in the spinach and crème fraîche.')).toEqual(['Baby spinach', 'Crème fraîche']);
  expect(used('Use ground pepper and baby carrots.')).toEqual([]);
});
