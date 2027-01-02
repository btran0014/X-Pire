import { format, parseISO } from 'date-fns';
import { z } from 'zod';

import type { IsoDate } from '@/lib/dates';

const storage = z.enum(['fridge', 'freezer', 'pantry']);
const source = z.enum(['foodkeeper', 'ai', 'manual']);
const food = { itemId: z.string(), name: z.string() };

/**
 * A change to the food list as the kitchen-assistant function proposes it (Change in
 * supabase/functions/kitchen-assistant/changes.ts). One that doesn't fit isn't shown, and so can't
 * be confirmed.
 */
export const changeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('used_up'), ...food }),
  z.object({ kind: z.literal('thrown_out'), ...food }),
  z.object({ kind: z.literal('quantity'), ...food, quantity: z.number(), was: z.number() }),
  z.object({ kind: z.literal('date'), ...food, expiresOn: z.string() }),
  z.object({
    kind: z.literal('move'),
    ...food,
    storage,
    expiresOn: z.string().nullable(),
    source,
  }),
  z.object({
    kind: z.literal('add'),
    name: z.string(),
    quantity: z.number(),
    storage,
    boughtOn: z.string(),
    expiresOn: z.string().nullable(),
    source,
  }),
]);

export type Change = z.infer<typeof changeSchema>;

const decisionSchema = z.array(
  z.object({ index: z.number(), done: z.boolean(), expiresOn: z.string().optional() }),
);
/** What was confirmed. `done` is false for food that had changed in the meantime. */
export type Decision = z.infer<typeof decisionSchema>;

export type Proposal = {
  messageId: string;
  /** `index` is its place in the saved proposal, which is how the server knows it. */
  changes: { index: number; change: Change }[];
  /** Null until they decide. Empty when they said no. */
  decision: Decision | null;
};

/** What to carry out. A date only when it isn't the proposed one. */
export type Choice = { index: number; expiresOn?: IsoDate };

/** Reads the actions columns of an answer. Null if it proposes nothing this version can show. */
export function toProposal(row: {
  messageId: string;
  actions: unknown;
  actionsApplied: unknown;
}): Proposal | null {
  const changes = (Array.isArray(row.actions) ? row.actions : []).flatMap((entry, index) => {
    const parsed = changeSchema.safeParse(entry);
    return parsed.success ? [{ index, change: parsed.data }] : [];
  });
  if (changes.length === 0) return null;
  return { messageId: row.messageId, changes, decision: toDecision(row.actionsApplied) };
}

export const toDecision = (value: unknown): Decision | null =>
  value == null ? null : (decisionSchema.safeParse(value).data ?? []);

/** "Used up", "7 left (was 10)", "Move to the freezer" */
export function changeText(change: Change): string {
  switch (change.kind) {
    case 'used_up':
      return 'Used up';
    case 'thrown_out':
      return 'Thrown out';
    case 'quantity':
      return `${change.quantity} left (was ${change.was})`;
    case 'date':
      return 'New date';
    case 'move':
      return `Move to the ${change.storage}${change.expiresOn ? '' : ', same date'}`;
    case 'add':
      return `Add ${change.quantity > 1 ? `${change.quantity} ` : ''}to the ${change.storage}`;
  }
}

/** The same once it happened. */
export function doneText(change: Change, picked: IsoDate | undefined): string {
  const date = picked ?? ('expiresOn' in change ? change.expiresOn : null);
  const by = date ? `, use by ${format(parseISO(date), 'MMM d')}` : '';
  switch (change.kind) {
    case 'used_up':
      return 'Used up';
    case 'thrown_out':
      return 'Thrown out';
    case 'quantity':
      return `${change.quantity} left`;
    case 'date':
      return `New date${by}`;
    case 'move':
      return `Moved to the ${change.storage}${by}`;
    case 'add':
      return `Added to the ${change.storage}${by}`;
  }
}

/** The date to show with a change, or undefined if it has none to set. */
export function proposedDate(change: Change): IsoDate | null | undefined {
  if (change.kind === 'add' || change.kind === 'date') return change.expiresOn;
  return change.kind === 'move' ? (change.expiresOn ?? undefined) : undefined;
}

/** Where a date comes from, when it isn't one they gave. */
export function dateNote(change: Change): string | null {
  if (change.kind !== 'add' && change.kind !== 'move') return null;
  if (change.source === 'foodkeeper') return 'Typical time from USDA FoodKeeper';
  return change.source === 'ai' ? 'An AI estimate, so check the package' : null;
}
