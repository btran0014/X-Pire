// Changes to the food list the kitchen assistant proposes ("I finished the milk"). Nothing here
// changes any food: the proposal is saved with the answer, and public.apply_chat_actions carries it
// out once the person has confirmed it. Pure, like logic.ts.
import { addDays, isIsoDate, type ShelfLifeRow, type StorageLocation } from '../_shared/logic.ts';

const MAX_CHANGES = 20;
const MAX_SHELF_LIFE_DAYS = 3650;
const KINDS = ['used_up', 'thrown_out', 'quantity', 'move', 'date', 'add'] as const;
const STORAGE: readonly StorageLocation[] = ['fridge', 'freezer', 'pantry'];

/** Where a proposed date comes from. 'manual' is a date the person gave or still has to pick. */
type DateSource = 'foodkeeper' | 'ai' | 'manual';

/**
 * As saved in chat_messages.actions. Read by public.apply_chat_actions and by changeSchema in
 * src/features/assistant/change.ts (a test checks the app's side).
 */
export type Change =
  | { kind: 'used_up' | 'thrown_out'; itemId: string; name: string }
  | { kind: 'quantity'; itemId: string; name: string; quantity: number; was: number }
  | { kind: 'date'; itemId: string; name: string; expiresOn: string }
  | {
      kind: 'move';
      itemId: string;
      name: string;
      storage: StorageLocation;
      /** Freezing and thawing change how long food keeps. Null leaves the date as it is. */
      expiresOn: string | null;
      source: DateSource;
    }
  | {
      kind: 'add';
      name: string;
      quantity: number;
      storage: StorageLocation;
      boughtOn: string;
      /** Null when nobody knows: the person picks it on the card. */
      expiresOn: string | null;
      source: DateSource;
    };

const nullable = (type: string) => ({ type: [type, 'null'] });

/** JSON Schema of one change in the model's answer. */
export const CHANGE_SCHEMA = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: KINDS },
    ref: nullable('string'),
    name: nullable('string'),
    quantity: nullable('integer'),
    storage: { type: ['string', 'null'], enum: [...STORAGE, null] },
    date: nullable('string'),
    shelf_life_days: nullable('integer'),
  },
  required: ['type', 'ref', 'name', 'quantity', 'storage', 'date', 'shelf_life_days'],
};

/** The part of the system prompt about changes. */
export const CHANGE_PROMPT = `Changes to their food list
- "changes" are proposals. The app shows them under your reply with a Confirm button, and nothing changes until they press it. So never say that something is done: say in one short sentence what you understood and that they can confirm it below.
- Only propose a change when they say that it happened or ask for it: they finished, ate, used, threw out, bought, moved or froze something, or a number or date is wrong. Never because you think food should go, and never for food they only plan to cook. Otherwise leave "changes" empty.
- If you can't tell which food they mean, or how much, ask, and leave "changes" empty. One change per food.
- type: "used_up" when a food is all gone because they ate or used it; "thrown_out" when they threw it away; "quantity" when some is left, with what is left now in quantity (10 eggs, used 3: 7); "move" with the new place in storage; "date" with the right date; "add" for food they bought or already have that isn't in <kitchen>.
- ref: the food's ref from <kitchen>. Needed for everything except "add". Food past its date can be used up or thrown out too.
- "add" needs name (the plain food, 1 to 5 words), quantity (number of packs or pieces, 1 if they don't say) and storage (where it is normally kept).
- date: yyyy-mm-dd, only when they told you one. Otherwise null, and for "add" and "move" give shelf_life_days: how many days it typically keeps there from today, or null if you aren't sure.
- In your earlier answers, "confirmed" says what became of a proposal. Don't propose the same change again. If they agree to one that isn't confirmed yet, tell them to press Confirm under it.
- Use null for every field that doesn't apply. You can't delete food for good or change anything else in the app.`;

/** A saved proposal the way the model writes one, so it can follow up on it. */
export function changeForModel(change: Change, refOf: (itemId: string) => string | null) {
  return {
    type: change.kind,
    // Food that has left the kitchen has no ref any more.
    ref: 'itemId' in change ? refOf(change.itemId) : null,
    name: change.name,
    quantity: 'quantity' in change ? change.quantity : null,
    storage: 'storage' in change ? change.storage : null,
    date: 'expiresOn' in change ? change.expiresOn : null,
    shelf_life_days: null,
  };
}

type Food = { id: string; name: string; quantity: number; storage: StorageLocation };

export type Draft = {
  change: Change;
  /** What the model thinks it keeps, used when FoodKeeper doesn't know. */
  shelfLifeDays: number | null;
};

const whole = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) && Math.round(value) >= min
    ? Math.min(max, Math.round(value))
    : null;

/** Checks the model's changes against the food that is really there. Anything odd is dropped. */
export function toDrafts(
  entries: unknown,
  { food, today }: { food: ReadonlyMap<string, Food>; today: string },
): Draft[] {
  const drafts: Draft[] = [];
  const changed = new Set<string>();
  for (const raw of Array.isArray(entries) ? entries : []) {
    if (drafts.length >= MAX_CHANGES) break;
    const draft = toDraft((raw ?? {}) as Record<string, unknown>, food, today);
    if (!draft) continue;
    const { change } = draft;
    const key = change.kind === 'add' ? `add ${change.name.toLowerCase()}` : change.itemId;
    if (changed.has(key)) continue;
    changed.add(key);
    drafts.push(draft);
  }
  return drafts;
}

function toDraft(
  e: Record<string, unknown>,
  food: ReadonlyMap<string, Food>,
  today: string,
): Draft | null {
  const storage = STORAGE.find((s) => s === e.storage) ?? null;
  // A date that has passed would make the food disappear from the list.
  const date = isIsoDate(e.date) && e.date >= today ? e.date : null;
  const shelfLifeDays = date ? null : whole(e.shelf_life_days, 0, MAX_SHELF_LIFE_DAYS);
  const quantity = whole(e.quantity, 0, 999);

  if (e.type === 'add') {
    const name =
      typeof e.name === 'string'
        ? e.name
            .replace(/[\p{Cc}*<>]/gu, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 100)
            .trim()
        : '';
    if (!name) return null;
    const change: Change = {
      kind: 'add',
      name,
      quantity: quantity || 1,
      storage: storage ?? 'fridge',
      boughtOn: today,
      expiresOn: date,
      source: 'manual',
    };
    return { change, shelfLifeDays };
  }

  const item = typeof e.ref === 'string' ? food.get(e.ref.trim()) : undefined;
  if (!item) return null;
  const which = { itemId: item.id, name: item.name };
  const draft = (change: Change): Draft => ({ change, shelfLifeDays });
  switch (e.type) {
    case 'used_up':
    case 'thrown_out':
      return draft({ kind: e.type, ...which });
    case 'quantity':
      if (quantity === null || quantity === item.quantity) return null;
      if (quantity === 0) return draft({ kind: 'used_up', ...which });
      return draft({ kind: 'quantity', ...which, quantity, was: item.quantity });
    case 'date':
      return date ? draft({ kind: 'date', ...which, expiresOn: date }) : null;
    case 'move':
      if (!storage || storage === item.storage) return null;
      return draft({ kind: 'move', ...which, storage, expiresOn: date, source: 'manual' });
    default:
      return null;
  }
}

/** True when a date should be looked up: new or moved food, and the person didn't say one. */
export const needsDate = ({ change }: Draft) =>
  (change.kind === 'add' || change.kind === 'move') && change.expiresOn === null;

/** Fills in the date: USDA FoodKeeper first, then the model's estimate, or else it stays open. */
export function withDate(
  { change, shelfLifeDays }: Draft,
  foodkeeper: ShelfLifeRow | null,
  today: string,
): Change {
  if (change.kind !== 'add' && change.kind !== 'move') return change;
  if (foodkeeper?.min_days != null) {
    return { ...change, expiresOn: addDays(today, foodkeeper.min_days), source: 'foodkeeper' };
  }
  if (shelfLifeDays !== null) {
    return { ...change, expiresOn: addDays(today, shelfLifeDays), source: 'ai' };
  }
  return change;
}
