/**
 * In-memory stand-in for the Supabase client, for screen and flow tests.
 *
 * It supports only the calls the app makes (see src/features/** /api.ts and the auth provider),
 * keeps rows per table, and records every call so a test can check what reached the "server".
 * Use it with:
 *
 *   jest.mock('@/lib/supabase', () => require('@/test-utils/fake-supabase').fakeSupabaseModule());
 *
 * and `fakeBackend()` inside the test to seed rows, fail calls or read what was written.
 * Items belong to a user and only the signed-in user's own are reachable, like RLS does it.
 * Real database rules (RLS, constraints) are covered by supabase/tests and tests/integration.
 */
import { FunctionsHttpError } from '@supabase/supabase-js';

import type { Item, ShelfLife } from '@/features/items/types';

type Row = Record<string, unknown>;
type Tables = {
  items: Row[];
  shelf_life: Row[];
  receipts: Row[];
  chat_conversations: Row[];
  chat_messages: Row[];
  recipes: Row[];
  kitchen_preferences: Row[];
};
const noRows = (): Tables => ({
  items: [],
  shelf_life: [],
  receipts: [],
  chat_conversations: [],
  chat_messages: [],
  recipes: [],
  kitchen_preferences: [],
});
type Result = { data: unknown; error: Error | null };
type FunctionHandler = (body: unknown) => unknown | Promise<unknown>;

export const FAKE_USER_ID = '00000000-0000-4000-8000-000000000001';

class Backend {
  tables: Tables = noRows();
  /** Every call that reached the fake server, in order: `items.insert`, `rpc.search_shelf_life`… */
  calls: { name: string; args: unknown }[] = [];
  functions: Record<string, FunctionHandler> = {};
  session: {
    user: { id: string; is_anonymous: boolean; email?: string };
    access_token: string;
  } | null = null;
  signInError: string | null = null;
  /** Existing email accounts, by address: any code signs in to that user id. */
  accounts: Record<string, string> = {};
  private failures = new Map<string, { error: Error; times: number }>();
  private nextId = 1;

  reset() {
    this.tables = noRows();
    this.calls = [];
    this.functions = {};
    this.session = null;
    this.signInError = null;
    this.accounts = {};
    this.failures.clear();
    this.nextId = 1;
  }

  /** Makes the next `times` calls with this name (`items.select`, `rpc.search_shelf_life`…) fail. */
  failNext(name: string, message = 'Network request failed', times = 1) {
    this.failures.set(name, { error: new Error(message), times });
  }

  /** Makes the next call to an edge function be refused, the way our functions refuse things. */
  refuseNext(fn: string, code: string, message: string) {
    const response = { json: async () => ({ error: code, message }) };
    this.failures.set(`functions.${fn}`, { error: new FunctionsHttpError(response), times: 1 });
  }

  /** Saves a chat as the kitchen-assistant function would. Returns its id. */
  seedChat(title: string, turns: [question: string, answer: string][], updatedAt = new Date()) {
    const id = this.newId();
    this.tables.chat_conversations.push({
      id,
      user_id: FAKE_USER_ID,
      title,
      updated_at: updatedAt.toISOString(),
    });
    for (const [question, answer] of turns) this.addTurn(id, this.newId(), question, answer);
    return id;
  }

  /** Returns the saved cards, as the function sends them. */
  addTurn(
    conversationId: string,
    requestId: string,
    question: string,
    answer: string,
    recipes: unknown[] = [],
    actions: unknown[] = [],
  ) {
    for (const [role, content] of [
      ['user', question],
      ['assistant', answer],
    ] as const) {
      this.tables.chat_messages.push({
        id: this.newId(),
        // Zero-padded: this fake sorts as text.
        seq: String(this.nextId).padStart(6, '0'),
        user_id: FAKE_USER_ID,
        conversation_id: conversationId,
        request_id: requestId,
        role,
        content,
        actions: role === 'assistant' ? actions : [],
        actions_applied: null,
      });
    }
    const message_id = this.tables.chat_messages.at(-1)!.id;
    const rows = recipes.map((recipe, position) => ({
      id: this.newId(),
      user_id: FAKE_USER_ID,
      message_id,
      position,
      recipe,
      cooked_at: null as string | null,
    }));
    this.tables.recipes.push(...rows);
    return rows;
  }

  takeFailure(name: string): Error | null {
    const failure = this.failures.get(name);
    if (!failure) return null;
    if (--failure.times <= 0) this.failures.delete(name);
    return failure.error;
  }

  newId(): string {
    const n = String(this.nextId++).padStart(12, '0');
    return `00000000-0000-4000-8000-${n}`;
  }

  /** Adds items as if they were already saved, filling the columns the database defaults. */
  seedItems(items: Partial<Item>[]): Item[] {
    const rows = items.map((item) => this.itemDefaults(item));
    this.tables.items.push(...rows);
    return rows as Item[];
  }

  seedShelfLife(rows: Partial<ShelfLife>[]) {
    rows.forEach((row, i) =>
      this.tables.shelf_life.push({
        id: i + 1,
        source_id: i + 1,
        category: null,
        subtitle: null,
        tips: null,
        keywords: [],
        min_days: null,
        max_days: null,
        storage: 'fridge',
        ...row,
      }),
    );
  }

  itemDefaults(item: Row): Row {
    const now = new Date().toISOString();
    return {
      id: this.newId(),
      user_id: FAKE_USER_ID,
      barcode: null,
      brand: null,
      confidence: null,
      emoji: null,
      image_url: null,
      receipt_id: null,
      quantity: 1,
      status: 'active',
      storage: 'fridge',
      expiry_source: 'manual',
      created_at: now,
      updated_at: now,
      ...item,
    };
  }
}

const backend = new Backend();

/** The fake server shared by the mocked `@/lib/supabase` module. */
export function fakeBackend(): Backend {
  return backend;
}

class Query implements PromiseLike<Result> {
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private payload: Row | Row[] | null = null;
  private filters: [string, unknown][] = [];
  private anyOf: [string, unknown[]][] = [];
  private excluded: [string, unknown][] = [];
  private sort: { column: string; ascending: boolean }[] = [];
  private window: [number, number] | null = null;
  private returning = false;
  private mode: 'many' | 'single' | 'maybeSingle' = 'many';

  constructor(private table: keyof Tables) {}

  select() {
    if (this.op === 'select') return this;
    this.returning = true;
    return this;
  }
  insert(rows: Row | Row[]) {
    this.op = 'insert';
    this.payload = rows;
    return this;
  }
  update(changes: Row) {
    this.op = 'update';
    this.payload = changes;
    return this;
  }
  /** One row per user, like kitchen_preferences. */
  upsert(row: Row) {
    this.op = 'upsert';
    this.payload = row;
    return this;
  }
  delete() {
    this.op = 'delete';
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push([column, value]);
    return this;
  }
  order(column: string, options?: { ascending?: boolean; referencedTable?: string }) {
    if (options?.referencedTable) return this;
    this.sort.push({ column, ascending: options?.ascending ?? true });
    return this;
  }
  in(column: string, values: unknown[]) {
    this.anyOf.push([column, values]);
    return this;
  }
  not(column: string, _operator: 'is', value: null) {
    this.excluded.push([column, value]);
    return this;
  }
  limit(count: number) {
    return this.range(0, count - 1);
  }
  /** Both ends included, like Supabase. */
  range(from: number, to: number) {
    this.window = [from, to];
    return this;
  }
  single() {
    this.mode = 'single';
    return this;
  }
  maybeSingle() {
    this.mode = 'maybeSingle';
    return this;
  }

  then<A = Result, B = never>(
    onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve()
      .then(() => this.run())
      .then(onFulfilled, onRejected);
  }

  private matches = (row: Row) =>
    (!('user_id' in row) || row.user_id === backend.session?.user.id) &&
    this.filters.every(([col, val]) => row[col] === val) &&
    this.anyOf.every(([col, vals]) => vals.includes(row[col])) &&
    this.excluded.every(([col, val]) => row[col] !== val);

  private run(): Result {
    const name = `${this.table}.${this.op}`;
    backend.calls.push({ name, args: { payload: this.payload, filters: this.filters } });
    const failure = backend.takeFailure(name);
    if (failure) return { data: null, error: failure };

    const rows = backend.tables[this.table];
    let out: Row[] = [];
    if (this.op === 'select') {
      out = rows.filter(this.matches);
      out = [...out].sort((a, b) => {
        for (const { column, ascending } of this.sort) {
          const order = String(a[column]).localeCompare(String(b[column]));
          if (order !== 0) return ascending ? order : -order;
        }
        return 0;
      });
      // Supabase never returns more than 1000 rows at once.
      const [from, to] = this.window ?? [0, Infinity];
      out = out.slice(from, Math.min(to + 1, from + 1000));
    } else if (this.op === 'insert') {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload ?? {}];
      out = list.map((row) =>
        this.table === 'items'
          ? backend.itemDefaults({ user_id: backend.session?.user.id, ...row })
          : { id: backend.newId(), ...row },
      );
      rows.push(...out);
    } else if (this.op === 'upsert') {
      const row = this.payload as Row;
      const existing = rows.find((r) => r.user_id === row.user_id);
      if (existing) Object.assign(existing, row);
      else rows.push({ ...row });
      out = [existing ?? row];
    } else if (this.op === 'update') {
      out = rows.filter(this.matches);
      out.forEach((row) =>
        Object.assign(row, this.payload, { updated_at: new Date().toISOString() }),
      );
    } else {
      out = rows.filter(this.matches);
      backend.tables[this.table] = rows.filter((row) => !this.matches(row));
      if (this.table === 'chat_conversations') {
        const gone = out.map((row) => row.id);
        backend.tables.chat_messages = backend.tables.chat_messages.filter(
          (m) => !gone.includes(m.conversation_id),
        );
      }
    }

    if (this.op !== 'select' && !this.returning) return { data: null, error: null };
    const copies = out.map((row) =>
      this.table === 'chat_messages'
        ? { ...row, recipes: backend.tables.recipes.filter((r) => r.message_id === row.id) }
        : { ...row },
    );
    if (this.mode === 'many') return { data: copies, error: null };
    if (this.mode === 'single' && copies.length !== 1) {
      return { data: null, error: new Error(`Expected one row, got ${copies.length}`) };
    }
    return { data: copies[0] ?? null, error: null };
  }
}

type AuthListener = (event: string, session: Backend['session']) => void;
const listeners = new Set<AuthListener>();

function emit(event: string) {
  listeners.forEach((listener) => listener(event, backend.session));
}

function searchShelfLife(args: { query: string; storage_filter?: string; max_results?: number }) {
  const words = args.query.toLowerCase().split(/\s+/).filter(Boolean);
  return backend.tables.shelf_life
    .filter((row) => !args.storage_filter || row.storage === args.storage_filter)
    .filter((row) => {
      const text = [row.name, ...((row.keywords as string[]) ?? [])].join(' ').toLowerCase();
      return words.some((w) => text.includes(w));
    })
    .slice(0, args.max_results ?? 8);
}

/** The kinds the screen tests use. supabase/tests covers the real function. */
function applyChatActions(args: {
  p_message_id: string;
  p_chosen: { index: number; expiresOn?: string }[];
}) {
  const message = backend.tables.chat_messages.find((m) => m.id === args.p_message_id);
  if (!message) return null;
  message.actions_applied ??= args.p_chosen.map(({ index, expiresOn }) => {
    const action = (message.actions as Row[])[index]!;
    const food = backend.tables.items.find((i) => i.id === action.itemId && i.status === 'active');
    if (action.kind === 'add') {
      const { name, quantity, storage, boughtOn } = action;
      const expires_on = expiresOn ?? action.expiresOn;
      const row = { name, quantity, storage, purchased_on: boughtOn, expires_on };
      backend.tables.items.push(backend.itemDefaults(row));
    } else if (food && action.kind === 'used_up') {
      food.status = 'consumed';
    }
    return { index, ...(expiresOn && { expiresOn }), done: action.kind === 'add' || !!food };
  });
  return message.actions_applied;
}

export const supabase = {
  from: (table: keyof Tables) => new Query(table),
  rpc: async (fn: string, args: Record<string, unknown>) => {
    const name = `rpc.${fn}`;
    backend.calls.push({ name, args });
    const failure = backend.takeFailure(name);
    if (failure) return { data: null, error: failure };
    if (fn === 'search_shelf_life') {
      return { data: searchShelfLife(args as never), error: null };
    }
    if (fn === 'apply_chat_actions') return { data: applyChatActions(args as never), error: null };
    return { data: null, error: new Error(`fake-supabase: no rpc ${fn}`) };
  },
  functions: {
    invoke: async (fn: string, options?: { body?: unknown }) => {
      const name = `functions.${fn}`;
      backend.calls.push({ name, args: options?.body });
      const failure = backend.takeFailure(name);
      if (failure) return { data: null, error: failure };
      const handler = backend.functions[fn];
      if (!handler) return { data: null, error: new Error(`fake-supabase: no function ${fn}`) };
      return { data: await handler(options?.body), error: null };
    },
  },
  auth: {
    getSession: async () => ({ data: { session: backend.session }, error: null }),
    signInAnonymously: async () => {
      backend.calls.push({ name: 'auth.signInAnonymously', args: null });
      if (backend.signInError) {
        return { data: { session: null }, error: new Error(backend.signInError) };
      }
      backend.session = {
        user: { id: FAKE_USER_ID, is_anonymous: true },
        access_token: 'fake-token',
      };
      setTimeout(() => emit('SIGNED_IN'), 0);
      return { data: { session: backend.session }, error: null };
    },
    signInWithOtp: async (args: { email: string }) => {
      backend.calls.push({ name: 'auth.signInWithOtp', args });
      return backend.accounts[args.email]
        ? { data: {}, error: null }
        : { data: {}, error: new Error('Signups not allowed for otp') };
    },
    verifyOtp: async (args: { email: string }) => {
      backend.calls.push({ name: 'auth.verifyOtp', args });
      const failure = backend.takeFailure('auth.verifyOtp');
      if (failure) return { data: { session: null }, error: failure };
      backend.session = {
        user: { id: backend.accounts[args.email]!, is_anonymous: false, email: args.email },
        access_token: 'fake-token',
      };
      emit('SIGNED_IN'); // like the real client, before the call resolves
      return { data: { session: backend.session }, error: null };
    },
    signOut: async (options?: { scope?: string }) => {
      backend.calls.push({ name: 'auth.signOut', args: options ?? null });
      backend.session = null;
      setTimeout(() => emit('SIGNED_OUT'), 0);
      return { error: null };
    },
    onAuthStateChange: (listener: AuthListener) => {
      listeners.add(listener);
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    },
    startAutoRefresh: () => undefined,
    stopAutoRefresh: () => undefined,
  },
};

/** Module shape of `@/lib/supabase`, for jest.mock. */
export function fakeSupabaseModule() {
  return { supabase, supabaseConfigError: null };
}

/** Clears rows, failures, calls and the session between tests. */
export function resetFakeBackend() {
  backend.reset();
  listeners.clear();
}
