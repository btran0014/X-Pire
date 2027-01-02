import { describe, expect, it } from '@jest/globals';

import { MAX_MESSAGE_CHARS } from '../../../../supabase/functions/kitchen-assistant/logic';
import type { Item } from '../../items/types';
import {
  addTyped,
  chatDate,
  COMMON_ALLERGIES,
  preferencesSummary,
  starterQuestions,
  toggleEntry,
  toTurns,
} from '../logic';
import { MAX_QUESTION_CHARS, NO_PREFERENCES } from '../types';

const TODAY = '2027-01-10';
const message = { recipes: [], proposal: null };
const food = (name: string, expires_on: string) => ({ name, expires_on }) as Item;

it('allows questions as long as the server does', () => {
  expect(MAX_QUESTION_CHARS).toBe(MAX_MESSAGE_CHARS);
});

describe('toTurns', () => {
  it('pairs questions with their answers and drops a cut-off start', () => {
    expect(
      toTurns([
        { ...message, requestId: 'a', role: 'assistant', content: 'Cut off' },
        { ...message, requestId: 'b', role: 'user', content: 'Dinner?' },
        { ...message, requestId: 'b', role: 'assistant', content: 'Soup.' },
      ]),
    ).toEqual([
      { requestId: 'b', question: 'Dinner?', answer: 'Soup.', recipes: [], proposal: null },
    ]);
  });
});

describe('starterQuestions', () => {
  it('names the two foods to eat first, but not expired ones', () => {
    const items = [
      food('Milk', '2027-01-12'),
      food('Ham', '2027-01-09'),
      food('Spinach', '2027-01-10'),
      food('Rice', '2027-06-01'),
    ];
    expect(starterQuestions(items, TODAY)[0]).toBe('What can I cook with the spinach and milk?');
  });

  it('shortens receipt names and skips ones that stay long', () => {
    const items = [
      food('Extra large organic free range something', '2027-01-10'),
      food('Chicken thighs, boneless and skinless', '2027-01-11'),
    ];
    expect(starterQuestions(items, TODAY)[0]).toBe('What can I cook with the chicken thighs?');
  });

  it('has questions for an empty kitchen and for one with nothing urgent', () => {
    expect(starterQuestions([], TODAY)).toHaveLength(3);
    expect(starterQuestions([food('Rice', '2027-06-01')], TODAY)).toEqual([
      'What should I eat first?',
      'What can I make without shopping?',
    ]);
  });
});

it('dates chats in words', () => {
  const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();
  expect(chatDate(at(2027, 1, 10), TODAY)).toBe('Today');
  expect(chatDate(at(2027, 1, 9), TODAY)).toBe('Yesterday');
  expect(chatDate(at(2027, 1, 2), TODAY)).toBe('Jan 2');
  expect(chatDate(at(2026, 12, 30), TODAY)).toBe('Dec 30, 2026');
});

describe('allergies and diet', () => {
  it('ticks and unticks, whatever the capitals', () => {
    expect(toggleEntry(['Eggs'], 'Milk')).toEqual(['Eggs', 'Milk']);
    expect(toggleEntry(['eggs', 'Milk'], 'Eggs')).toEqual(['Milk']);
  });

  it('adds typed entries once, splitting lists and using the usual spelling', () => {
    expect(addTyped(['Eggs'], ' kiwi,  eggs; tree nuts , ', COMMON_ALLERGIES)).toEqual([
      'Eggs',
      'Kiwi',
      'Tree nuts',
    ]);
  });

  it('never makes a list the database would refuse', () => {
    const many = Array.from({ length: 50 }, (_, i) => `${i} ${'x'.repeat(50)}`).join(',');
    const list = addTyped([], many);
    expect(list).toHaveLength(30);
    expect(list.join(',').length).toBeLessThanOrEqual(1000);
  });

  it('sums up in one line', () => {
    expect(preferencesSummary(undefined)).toBe('None added yet');
    expect(preferencesSummary({ ...NO_PREFERENCES, allergies: ['Peanuts'], diet: ['Vegan'] })).toBe(
      'Peanuts, Vegan',
    );
  });
});
