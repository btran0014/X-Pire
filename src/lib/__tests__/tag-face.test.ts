import { describe, expect, it } from '@jest/globals';

import { tagFace } from '../tag-face';

const TODAY = '2026-11-28';

describe('tagFace', () => {
  it.each([
    ['2026-11-26', { figure: '−2', unit: 'Expired', tone: 'expired' }],
    ['2026-11-28', { figure: '0', unit: 'Today', tone: 'soon' }],
    ['2026-11-29', { figure: '1', unit: 'Day', tone: 'soon' }],
    ['2026-12-01', { figure: '3', unit: 'Days', tone: 'soon' }],
    ['2026-12-05', { figure: '7', unit: 'Days', tone: 'fresh' }],
    ['2026-12-19', { figure: '3', unit: 'Wks', tone: 'fresh' }],
    ['2027-05-28', { figure: '6', unit: 'Mo', tone: 'fresh' }],
  ])('%s', (date, expected) => {
    expect(tagFace(date, TODAY)).toMatchObject(expected);
  });

  it('speaks the state, not just the colour', () => {
    expect(tagFace('2026-11-27', TODAY).spoken).toBe('Expired 1 day ago');
    expect(tagFace('2026-11-30', TODAY).spoken).toBe('Use soon, 2 days left');
    expect(tagFace(null, TODAY)).toMatchObject({ figure: '?', unit: 'Set date', tone: 'none' });
  });
});
