// Recipes the kitchen assistant writes: what to ask the model for, and turning its answer into
// something the app can trust. Pure, like logic.ts.
import { findAllergen } from './allergens.ts';

export const MAX_RECIPES = 3;
const MAX_INGREDIENTS = 30;
const MAX_STEPS = 20;

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

/**
 * As saved in the recipes table and read by the app. Old rows stay, so only add fields, and keep
 * it in step with recipeSchema in src/features/assistant/recipe.ts (a test checks that).
 */
export type Recipe = {
  title: string;
  summary: string;
  servings: number;
  minutes: number;
  difficulty: (typeof DIFFICULTIES)[number];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  tips: string[];
  swaps: string[];
  /** "Cook chicken to 165°F (74°C) inside", if it has food that needs it. */
  safeTemperature: string | null;
  /** Allergies this may set off, found by our own check. */
  warnings: { allergy: string; food: string }[];
};

export type RecipeIngredient = {
  name: string;
  /** For `servings` people. Null for "to taste". */
  amount: number | null;
  unit: string | null;
  /** "finely chopped" */
  note: string | null;
  source: 'kitchen' | 'basic' | 'buy';
  /** The food in the kitchen it uses. */
  itemId: string | null;
};

export type RecipeStep = {
  text: string;
  /** How long to wait or cook, if the step has a time. */
  minutes: number | null;
  /** How to tell it is done. */
  doneWhen: string | null;
};

const nullable = (type: string) => ({ type: [type, 'null'] });
const strings = { type: 'array', items: { type: 'string' } };

/** JSON Schema of one recipe in the model's answer. */
export const RECIPE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    summary: { type: 'string' },
    servings: { type: 'integer' },
    minutes: { type: 'integer' },
    difficulty: { type: 'string', enum: DIFFICULTIES },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          ref: nullable('string'),
          amount: nullable('number'),
          unit: nullable('string'),
          note: nullable('string'),
        },
        required: ['name', 'ref', 'amount', 'unit', 'note'],
      },
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          minutes: nullable('integer'),
          done_when: nullable('string'),
        },
        required: ['text', 'minutes', 'done_when'],
      },
    },
    tips: strings,
    swaps: strings,
    safe_temperature: nullable('string'),
  },
  required: [
    'title',
    'summary',
    'servings',
    'minutes',
    'difficulty',
    'ingredients',
    'steps',
    'tips',
    'swaps',
    'safe_temperature',
  ],
};

/** The part of the system prompt about recipe cards. */
export const RECIPE_PROMPT = `Recipe cards
- "recipes" are cards the app shows under your reply. Fill it when they want something to cook: two for an open question, one when they ask for a certain dish or a change to one, never more than ${MAX_RECIPES}. For anything else (what to eat first, storage, a yes or no) leave it empty.
- With cards, "reply" is one or two sentences on why these dishes. Don't list ingredients or steps there.
- Every card is a complete recipe that someone who has never cooked it can follow.
- title: the dish in 2 to 6 words. summary: one short sentence on what it is like.
- servings: the number of people they usually cook for, unless they say otherwise. minutes: start to finish, preparation included.
- ingredients: every food in the recipe, once each. ref: the food's ref from <kitchen>, like "i3", or null if it isn't there. amount and unit: for that number of servings, in US units (cup, tbsp, tsp, oz, lb) unless they use metric; unit is null for things you count ("2 eggs"); both are null for "to taste". note: how to prepare it ("finely chopped"), or null.
- steps: one action each, in order, with the pan, the heat and what to do. Never write an amount in a step: the app changes amounts when the number of people changes. minutes: how long that step cooks or waits, or null if it has no time. done_when: what it looks, smells or feels like when it is done, as the end of the sentence "Done when …" ("the edges are golden"), or null.
- tips: up to 3, for a better result or for keeping leftovers. swaps: up to 3, for something missing ("No spinach? Use kale.").
- safe_temperature: the safe inside temperature when it has meat, poultry, fish or eggs, like "Cook the chicken to 165°F (74°C) inside"; otherwise null.`;

type Ref = { id: string };

/** One line of plain text, or null if there is none. */
const line = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null;
  const text = value
    .replace(/[\p{Cc}*<>]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text && !/^(null|none|n\/a)$/i.test(text) ? text.slice(0, max).trim() : null;
};

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function number(value: unknown, min: number, max: number): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= min ? Math.min(n, max) : null;
}

const whole = (value: unknown, min: number, max: number) => {
  const n = number(value, min, max);
  return n === null ? null : Math.round(n);
};

/** The only foods everyone is assumed to have, whatever the model says. */
const BASIC =
  /^((cold|warm|hot|boiling|iced?|tap) )?water$|^((sea|table|kosher|flaky) )?salt( (and|&) ((freshly )?(ground )?black )?pepper)?$|^((freshly )?ground )?(black |white )?pepper$|^((extra[- ]virgin )?olive |vegetable |cooking |sunflower |canola |rapeseed |neutral )?oil$/i;

/** One recipe from the model's answer, or null if it can't be cooked from. */
export function toRecipe(
  entry: unknown,
  context: {
    /** Food that may be used, by ref. Food past its date isn't in here. */
    refs: ReadonlyMap<string, Ref>;
    allergies: readonly string[];
    servings: number;
  },
): Recipe | null {
  const e = (entry ?? {}) as Record<string, unknown>;
  const title = line(e.title, 80);
  const ingredients = list(e.ingredients)
    .slice(0, MAX_INGREDIENTS)
    .flatMap((raw): RecipeIngredient[] => {
      const i = (raw ?? {}) as Record<string, unknown>;
      const name = line(i.name, 80);
      if (!name) return [];
      const item = typeof i.ref === 'string' ? context.refs.get(i.ref.trim()) : undefined;
      const amount = number(i.amount, 0.01, 10_000);
      return [
        {
          name,
          amount,
          unit: amount === null ? null : line(i.unit, 20),
          note: line(i.note, 80),
          source: item ? 'kitchen' : BASIC.test(name) ? 'basic' : 'buy',
          itemId: item?.id ?? null,
        },
      ];
    });
  const steps = list(e.steps)
    .slice(0, MAX_STEPS)
    .flatMap((raw): RecipeStep[] => {
      const s = (raw ?? {}) as Record<string, unknown>;
      const text = line(s.text, 500)?.replace(/^(step )?\d+[.):]\s*/i, '');
      if (!text) return [];
      return [{ text, minutes: whole(s.minutes, 1, 1440), doneWhen: line(s.done_when, 200) }];
    });
  if (!title || ingredients.length === 0 || steps.length === 0) return null;

  const safe = (text: string) => context.allergies.every((a) => findAllergen(text, a) === null);
  const notes = (value: unknown) =>
    list(value)
      .map((t) => line(t, 240))
      .filter((t) => t !== null)
      .filter(safe)
      .slice(0, 3);
  const everything = [
    ...ingredients.map((i) => `${i.name} ${i.note ?? ''}`),
    title,
    ...steps.map((s) => s.text),
  ].join('\n');

  return {
    title,
    summary: line(e.summary, 200) ?? '',
    servings: whole(e.servings, 1, 24) ?? context.servings,
    minutes:
      whole(e.minutes, 1, 1440) ??
      Math.max(
        1,
        steps.reduce((sum, s) => sum + (s.minutes ?? 2), 0),
      ),
    difficulty: DIFFICULTIES.find((d) => d === e.difficulty) ?? 'easy',
    ingredients,
    steps,
    tips: notes(e.tips),
    swaps: notes(e.swaps),
    safeTemperature: line(e.safe_temperature, 200),
    warnings: context.allergies.flatMap((allergy) => {
      const food = findAllergen(everything, allergy);
      return food ? [{ allergy, food: food.toLowerCase() }] : [];
    }),
  };
}

/** A saved recipe the way the model writes them, so it can change one it suggested earlier. */
export function forModel(recipe: Recipe, refOf: (itemId: string) => string | null) {
  return {
    title: recipe.title,
    summary: recipe.summary,
    servings: recipe.servings,
    minutes: recipe.minutes,
    difficulty: recipe.difficulty,
    ingredients: recipe.ingredients.map(({ name, amount, unit, note, itemId }) => ({
      name,
      ref: itemId && refOf(itemId),
      amount,
      unit,
      note,
    })),
    steps: recipe.steps.map((s) => ({ text: s.text, minutes: s.minutes, done_when: s.doneWhen })),
    tips: recipe.tips,
    swaps: recipe.swaps,
    safe_temperature: recipe.safeTemperature,
  };
}
