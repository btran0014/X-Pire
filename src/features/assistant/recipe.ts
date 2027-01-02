import { z } from 'zod';

import type { Item } from '../items/types';

/**
 * A recipe as the kitchen-assistant function saves it (Recipe in
 * supabase/functions/kitchen-assistant/recipes.ts). One that doesn't fit isn't shown.
 */
export const recipeSchema = z.object({
  title: z.string(),
  summary: z.string(),
  servings: z.number().positive(),
  minutes: z.number(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  ingredients: z.array(
    z.object({
      name: z.string(),
      amount: z.number().nullable(),
      unit: z.string().nullable(),
      note: z.string().nullable(),
      source: z.enum(['kitchen', 'basic', 'buy']),
      itemId: z.string().nullable(),
    }),
  ),
  steps: z.array(
    z.object({
      text: z.string(),
      minutes: z.number().nullable(),
      doneWhen: z.string().nullable(),
    }),
  ),
  tips: z.array(z.string()),
  swaps: z.array(z.string()),
  safeTemperature: z.string().nullable(),
  warnings: z.array(z.object({ allergy: z.string(), food: z.string() })),
});

export type Recipe = z.infer<typeof recipeSchema>;
export type Ingredient = Recipe['ingredients'][number];

export type SavedRecipe = { id: string; recipe: Recipe; cookedAt: string | null };

/** Rows of the recipes table, leaving out any this app version can't read. */
export function toSavedRecipes(
  rows: readonly { id: string; recipe: unknown; cooked_at: string | null }[],
): SavedRecipe[] {
  return rows.flatMap(({ id, recipe, cooked_at }) => {
    const parsed = recipeSchema.safeParse(recipe);
    return parsed.success ? [{ id, recipe: parsed.data, cookedAt: cooked_at }] : [];
  });
}

/** "45 min", "1 h", "1 h 20 min" */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? `${hours} h` : '', rest || !hours ? `${rest} min` : ''].filter(Boolean).join(' ');
}

const DIFFICULTY = { easy: 'Easy', medium: 'Medium', hard: 'Takes practice' } as const;

export const recipeFacts = (recipe: Recipe) =>
  `${formatMinutes(recipe.minutes)} · ${DIFFICULTY[recipe.difficulty]}`;

/** "May contain milk (feta) and eggs." */
export function warningText(warnings: Recipe['warnings']): string {
  const parts = warnings.map(({ allergy, food }) => {
    const name = allergy.toLowerCase();
    return name.includes(food) || food.includes(name) ? name : `${name} (${food})`;
  });
  return `May contain ${parts.join(' and ')}.`;
}

const FRACTIONS: readonly [number, string][] = [
  [0, ''],
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [1 / 2, '½'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [1, ''],
];

/** Weighed or poured by number; everything else is measured in cups, spoons and halves. */
const METRIC = /^(g|kg|ml|cl|dl|l|grams?|kilos?|lit(er|re)s?)$/i;
const ABBREVIATED = /^(tsp|tbsp|oz|lb|fl oz|qt|pt)\.?$/i;

/** "1½", "⅓", "350" */
function formatNumber(n: number, metric: boolean): string {
  if (metric) return String(n >= 20 ? Math.round(n / 5) * 5 : Math.round(n * 10) / 10);
  if (n >= 10) return String(Math.round(n));
  const whole = Math.floor(n);
  const [value, sign] = FRACTIONS.reduce((best, next) =>
    Math.abs(next[0] - (n - whole)) < Math.abs(best[0] - (n - whole)) ? next : best,
  );
  // A pinch of a pinch is still something.
  if (whole === 0 && value === 0) return '⅛';
  const shown = value === 1 ? whole + 1 : whole;
  return `${shown || ''}${sign}`;
}

/** "1½ cups", "2 tbsp", "4", or null for "to taste". */
export function formatAmount(
  { amount, unit }: Pick<Ingredient, 'amount' | 'unit'>,
  /** How much bigger or smaller than the recipe was written. */
  scale = 1,
): string | null {
  if (amount === null) return null;
  const metric = !!unit && METRIC.test(unit);
  const number = formatNumber(amount * scale, metric);
  if (!unit) return number;
  const one = /^[1¼½¾⅓⅔⅛]$/.test(number);
  const plural =
    one || metric || ABBREVIATED.test(unit) || !/^[a-z]+[a-rt-z]$/i.test(unit)
      ? unit
      : `${unit}${/(ch|sh|x)$/i.test(unit) ? 'es' : 's'}`;
  return `${number} ${plural}`;
}

/** Words too common in food names to point at one: "fresh basil", "ground beef". */
const VAGUE = /^(and|the|for|with|fresh|dried|ground|large|small|baby|whole|plain|sliced|chopped)$/;

/** What a step uses, for its amounts: steps are written without them, as the number of people changes. */
export function ingredientsInStep(text: string, ingredients: readonly Ingredient[]): Ingredient[] {
  // Without the plural, so "tomatoes" and "tomato" meet.
  const words = (s: string) =>
    (s.toLowerCase().match(/\p{L}{3,}/gu) ?? []).map((w) => w.replace(/(?<=..)(es|s)$/, ''));
  const used = new Set(words(text));
  return ingredients.filter((i) => words(i.name).some((w) => !VAGUE.test(w) && used.has(w)));
}

export type Groups = {
  /** With the food as it is now, for its date. No food when the kitchen couldn't be loaded. */
  kitchen: { ingredient: Ingredient; item: Item | null }[];
  basics: Ingredient[];
  buy: Ingredient[];
};

/** Food that was in the kitchen when the recipe was written, but is gone now, has to be bought. */
export function groupIngredients(recipe: Recipe, items: readonly Item[] | undefined): Groups {
  const groups: Groups = { kitchen: [], basics: [], buy: [] };
  for (const ingredient of recipe.ingredients) {
    const item = items?.find((i) => i.id === ingredient.itemId) ?? null;
    if (item || (!items && ingredient.itemId)) groups.kitchen.push({ ingredient, item });
    else if (ingredient.source === 'basic') groups.basics.push(ingredient);
    else groups.buy.push(ingredient);
  }
  return groups;
}
