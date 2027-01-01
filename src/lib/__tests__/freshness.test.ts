import { describe, expect, it } from '@jest/globals';

import { freshness } from '../freshness';

const TODAY = '2026-11-28';

describe('freshness', () => {
  it.each([
    ['2026-11-26', { word: 'Expired', tone: 'expired' }],
    ['2026-11-28', { word: 'Today', tone: 'expired' }],
    ['2026-11-29', { word: 'Tomorrow', tone: 'soon' }],
    ['2026-12-01', { word: '3 days', tone: 'soon' }],
    ['2026-12-05', { word: '7 days', tone: 'fresh' }],
    ['2026-12-19', { word: '3 weeks', tone: 'fresh' }],
    ['2027-05-28', { word: '6 months', tone: 'fresh' }],
  ])('%s', (date, expected) => {
    expect(freshness(date, TODAY)).toMatchObject(expected);
  });

  it('speaks the state, not just the colour', () => {
    expect(freshness('2026-11-26', TODAY).spoken).toBe('Expired 2 days ago');
    expect(freshness('2026-11-27', TODAY).spoken).toBe('Expired 1 day ago');
    expect(freshness('2026-11-28', TODAY).spoken).toBe('Use today');
    expect(freshness('2026-11-30', TODAY).spoken).toBe('Use soon, 2 days left');
    expect(freshness(null, TODAY)).toMatchObject({ word: 'No date', tone: 'none' });
  });
});
