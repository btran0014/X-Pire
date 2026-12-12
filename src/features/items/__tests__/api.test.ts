import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type Call = { table: string; op: string; args: unknown[] };

const mockCalls: Call[] = [];
let mockRows: { id: string; expires_on: string }[] = [];
let mockUpdateFails = false;

/** A tiny stand-in for the Supabase query mockBuilder that records each call. */
function mockBuilder(table: string) {
  const record = (op: string, ...args: unknown[]) => mockCalls.push({ table, op, args });
  let mode: 'select' | 'update' | 'delete' = 'select';
  const chain = {
    select: (...args: unknown[]) => (record('select', ...args), chain),
    eq: (...args: unknown[]) => (record('eq', ...args), chain),
    in: (...args: unknown[]) => (record('in', ...args), chain),
    order: (...args: unknown[]) => (record('order', ...args), chain),
    update: (...args: unknown[]) => ((mode = 'update'), record('update', ...args), chain),
    delete: () => ((mode = 'delete'), record('delete'), chain),
    then: (resolve: (v: unknown) => void) => {
      if (mode === 'update' && mockUpdateFails) resolve({ data: null, error: new Error('nope') });
      else if (mode === 'select') resolve({ data: mockRows, error: null });
      else resolve({ data: [], error: null });
    },
  };
  return chain;
}

jest.mock('@/lib/supabase', () => ({ supabase: { from: (table: string) => mockBuilder(table) } }));

// eslint-disable-next-line import/first
import { deleteItems, fetchActiveItems, updateItems } from '../api';

beforeEach(() => {
  mockCalls.length = 0;
  mockUpdateFails = false;
  mockRows = [
    { id: 'milk', expires_on: '2026-11-27' },
    { id: 'old', expires_on: '2026-11-20' },
    { id: 'peas', expires_on: '2027-03-01' },
  ];
});

describe('fetchActiveItems', () => {
  it('marks items more than a day past their date as thrown out and leaves them out', async () => {
    const items = await fetchActiveItems('2026-11-28');
    expect(items.map((i) => i.id)).toEqual(['milk', 'peas']);
    expect(mockCalls).toContainEqual({
      table: 'items',
      op: 'update',
      args: [{ status: 'discarded' }],
    });
    expect(mockCalls).toContainEqual({ table: 'items', op: 'in', args: ['id', ['old']] });
  });

  it('changes nothing when nothing is past the grace day', async () => {
    mockRows = mockRows.filter((r) => r.id !== 'old');
    await fetchActiveItems('2026-11-28');
    expect(mockCalls.some((c) => c.op === 'update')).toBe(false);
  });

  it('still hides stale items when marking them fails', async () => {
    mockUpdateFails = true;
    const items = await fetchActiveItems('2026-11-28');
    expect(items.map((i) => i.id)).toEqual(['milk', 'peas']);
  });
});

describe('bulk changes', () => {
  it('updates and deletes several items by id', async () => {
    await updateItems(['a', 'b'], { status: 'consumed' });
    await deleteItems(['c']);
    expect(mockCalls).toContainEqual({ table: 'items', op: 'in', args: ['id', ['a', 'b']] });
    expect(mockCalls).toContainEqual({ table: 'items', op: 'delete', args: [] });
    expect(mockCalls).toContainEqual({ table: 'items', op: 'in', args: ['id', ['c']] });
  });

  it('makes no request for an empty selection', async () => {
    await updateItems([], { status: 'consumed' });
    await deleteItems([]);
    expect(mockCalls).toEqual([]);
  });
});
