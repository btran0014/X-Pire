import { describe, expect, it } from '@jest/globals';

import { describeError } from '../errors';

describe('describeError', () => {
  it('explains offline / paused server', () => {
    expect(describeError(new TypeError('Network request failed'))).toMatch(
      /Can't reach the server/,
    );
    expect(describeError(new TypeError('Failed to fetch'))).toMatch(/asleep/);
  });
  it('explains expired sessions and server errors', () => {
    expect(describeError(new Error('JWT expired'))).toMatch(/session expired/);
    expect(describeError(new Error('503 Service Unavailable'))).toMatch(/trouble/);
  });
  it('understands the plain error objects Supabase returns for database calls', () => {
    const offline = {
      message: 'TypeError: Network request failed',
      details: '',
      hint: '',
      code: '',
    };
    expect(describeError(offline, 'Could not load.')).toMatch(/Can't reach the server/);
    expect(describeError({ message: 'JWT expired', code: 'PGRST303' })).toMatch(/session expired/);
    expect(describeError({ code: 'x' }, 'Could not load.')).toBe('Could not load.');
  });
  it('does not mistake other numbers for a server error', () => {
    expect(describeError({ message: 'value 1500 is out of range' }, 'No.')).toBe('No.');
  });
  it('falls back for anything else', () => {
    expect(describeError(new Error('weird'), 'Could not load.')).toBe('Could not load.');
    expect(describeError(undefined)).toBe('Something went wrong.');
  });
});
