import { describe, expect, it } from '@jest/globals';

import type { ShelfLifeRow } from '../../_shared/logic';
import { needsDate, toDrafts, withDate } from '../changes';

const TODAY = '2026-12-31';
const food = new Map([
  ['i1', { id: 'ham', name: 'Ham', quantity: 1, storage: 'fridge' as const }],
  ['i2', { id: 'eggs', name: 'Eggs', quantity: 10, storage: 'fridge' as const }],
]);
const read = (...entries: unknown[]) =>
  toDrafts(entries, { food, today: TODAY }).map((d) => d.change);

describe('toDrafts', () => {
  it('reads each kind of change, with the real name of the food', () => {
    expect(read({ type: 'used_up', ref: 'i1', name: 'Turkey' })).toEqual([
      { kind: 'used_up', itemId: 'ham', name: 'Ham' },
    ]);
    expect(read({ type: 'quantity', ref: 'i2', quantity: 7 })).toEqual([
      { kind: 'quantity', itemId: 'eggs', name: 'Eggs', quantity: 7, was: 10 },
    ]);
    expect(read({ type: 'date', ref: 'i2', date: '2027-01-09' })).toEqual([
      { kind: 'date', itemId: 'eggs', name: 'Eggs', expiresOn: '2027-01-09' },
    ]);
    expect(read({ type: 'move', ref: 'i1', storage: 'freezer' })).toMatchObject([
      { kind: 'move', storage: 'freezer', expiresOn: null },
    ]);
    expect(read({ type: 'add', name: ' Oat\n milk ', storage: 'fridge' })).toEqual([
      {
        kind: 'add',
        name: 'Oat milk',
        quantity: 1,
        storage: 'fridge',
        boughtOn: TODAY,
        expiresOn: null,
        source: 'manual',
      },
    ]);
  });

  it('treats none left as used up', () => {
    expect(read({ type: 'quantity', ref: 'i2', quantity: 0 })[0]!.kind).toBe('used_up');
  });

  it.each([
    ['a made-up ref', { type: 'used_up', ref: 'i9' }],
    ['no ref', { type: 'thrown_out', name: 'Ham' }],
    ['deleting', { type: 'delete', ref: 'i1' }],
    ['the same quantity', { type: 'quantity', ref: 'i2', quantity: 10 }],
    ['a place it already is', { type: 'move', ref: 'i1', storage: 'fridge' }],
    ['a place that does not exist', { type: 'move', ref: 'i1', storage: 'cellar' }],
    ['a date that has passed', { type: 'date', ref: 'i1', date: '2026-12-30' }],
    ['a date that is none', { type: 'date', ref: 'i1', date: '2027-02-30' }],
    ['a food without a name', { type: 'add', name: '<>' }],
    ['junk', 'milk'],
    ['nothing', null],
  ])('drops %s', (_what, entry) => {
    expect(read(entry)).toEqual([]);
  });

  it('keeps one change per food, and not too many', () => {
    expect(read({ type: 'used_up', ref: 'i1' }, { type: 'thrown_out', ref: 'i1' })).toHaveLength(1);
    expect(read({ type: 'add', name: 'Milk' }, { type: 'add', name: 'milk' })).toHaveLength(1);
    const many = Array.from({ length: 50 }, (_, i) => ({ type: 'add', name: `Food ${i}` }));
    expect(read(...many)).toHaveLength(20);
    expect(toDrafts('none', { food, today: TODAY })).toEqual([]);
  });
});

describe('dates for new and moved food', () => {
  const draft = (entry: object) => toDrafts([entry], { food, today: TODAY })[0]!;
  const row = { name: 'Milk', min_days: 7 } as ShelfLifeRow;
  const milk = { type: 'add', name: 'Milk', storage: 'fridge', shelf_life_days: 5 };

  it('uses FoodKeeper, then the estimate, and otherwise leaves it open', () => {
    expect(withDate(draft(milk), row, TODAY)).toMatchObject({
      expiresOn: '2027-01-07',
      source: 'foodkeeper',
    });
    expect(withDate(draft(milk), { ...row, min_days: null }, TODAY)).toMatchObject({
      expiresOn: '2027-01-05',
      source: 'ai',
    });
    expect(withDate(draft({ ...milk, shelf_life_days: null }), null, TODAY)).toMatchObject({
      expiresOn: null,
      source: 'manual',
    });
  });

  it('never replaces a date the person gave', () => {
    const told = draft({ ...milk, date: '2027-01-02' });
    expect(needsDate(told)).toBe(false);
    expect(told.change).toMatchObject({ expiresOn: '2027-01-02', source: 'manual' });
    expect(needsDate(draft(milk))).toBe(true);
    expect(needsDate(draft({ type: 'used_up', ref: 'i1' }))).toBe(false);
  });
});
