import { format, parseISO } from 'date-fns';

import { daysUntil, EXPIRING_SOON_DAYS, toIsoDate, type IsoDate } from '@/lib/dates';

import type { Item } from '../items/types';
import type { ChatMessage, Preferences, Turn } from './types';

/** Pairs each question with its answer. */
export function toTurns(messages: readonly ChatMessage[]): Turn[] {
  const turns: Turn[] = [];
  for (const message of messages) {
    const last = turns.at(-1);
    if (message.role === 'user') {
      turns.push({
        requestId: message.requestId,
        question: message.content,
        answer: null,
        recipes: [],
        proposal: null,
      });
    } else if (last?.requestId === message.requestId) {
      last.answer = message.content;
      last.recipes = message.recipes;
      last.proposal = message.proposal;
    }
    // An answer without its question is the cut-off start of a long chat: left out.
  }
  return turns;
}

/** "the spinach", "the spinach and milk", "the spinach, milk and eggs" */
function theFoods(names: readonly string[]): string {
  const lower = names.map((n) => n.toLowerCase());
  const last = lower.pop()!;
  return `the ${lower.length > 0 ? `${lower.join(', ')} and ${last}` : last}`;
}

const MAX_STARTER_NAME = 24;

/** Questions to start with, built from what is in the kitchen and needs eating. */
export function starterQuestions(items: readonly Item[], today: IsoDate): string[] {
  if (items.length === 0) {
    return [
      'What should I always have in my kitchen?',
      'What is a quick dinner with few ingredients?',
      'How do I keep vegetables fresh for longer?',
    ];
  }
  const soon = items
    .filter((i) => {
      const days = daysUntil(i.expires_on, today);
      return days >= 0 && days <= EXPIRING_SOON_DAYS;
    })
    .sort((a, b) => a.expires_on.localeCompare(b.expires_on) || a.name.localeCompare(b.name));
  // Long receipt names ("Chicken thighs, boneless and skinless") make clumsy questions.
  const names = soon.map((i) => i.name.split(',')[0]!.trim());
  const short = names.filter((n) => n.length <= MAX_STARTER_NAME).slice(0, 2);
  return [
    ...(short.length > 0 ? [`What can I cook with ${theFoods(short)}?`] : []),
    'What should I eat first?',
    'What can I make without shopping?',
  ];
}

/** "Today", "Yesterday", "Dec 12", "Dec 12, 2025" */
export function chatDate(timestamp: string, today: IsoDate): string {
  const date = parseISO(timestamp);
  const days = -daysUntil(toIsoDate(date), today);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return format(
    date,
    date.getFullYear() === parseISO(today).getFullYear() ? 'MMM d' : 'MMM d, yyyy',
  );
}

/** One line for settings and the chat: "Peanuts, Eggs, Vegetarian" */
export function preferencesSummary(preferences: Preferences | undefined): string {
  const all = preferences ? [...preferences.allergies, ...preferences.diet] : [];
  return all.length > 0 ? all.join(', ') : 'None added yet';
}

/** The nine allergens US labels must name. Anything else can be typed. */
export const COMMON_ALLERGIES = [
  'Peanuts',
  'Tree nuts',
  'Milk',
  'Eggs',
  'Wheat',
  'Soy',
  'Fish',
  'Shellfish',
  'Sesame',
] as const;

export const COMMON_DIETS = [
  'Vegetarian',
  'Vegan',
  'Pescatarian',
  'Halal',
  'Kosher',
  'Gluten-free',
] as const;

/** Same limits as the kitchen_preferences table. */
const MAX_ENTRIES = 30;
const MAX_ENTRY_CHARS = 30;

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function toggleEntry(list: readonly string[], entry: string): string[] {
  return list.some((e) => same(e, entry))
    ? list.filter((e) => !same(e, entry))
    : [...list, entry].slice(0, MAX_ENTRIES);
}

/** Adds what was typed ("kiwi, mustard"), using the usual spelling of the common ones. */
export function addTyped(
  list: readonly string[],
  typed: string,
  common: readonly string[] = [],
): string[] {
  const next = [...list];
  for (const part of typed.split(/[,;\n]/)) {
    const text = part.replace(/\s+/g, ' ').trim().slice(0, MAX_ENTRY_CHARS).trim();
    if (!text || next.length >= MAX_ENTRIES || next.some((e) => same(e, text))) continue;
    next.push(common.find((c) => same(c, text)) ?? text[0]!.toUpperCase() + text.slice(1));
  }
  return next;
}
