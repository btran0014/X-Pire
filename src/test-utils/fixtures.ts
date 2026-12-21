/** Test data with dates relative to today, so tests don't go stale. */
import type { Item } from '@/features/items/types';
import { addDaysIso, todayIso } from '@/lib/dates';

export const today = () => todayIso();
export const inDays = (days: number) => addDaysIso(todayIso(), days);

/** An item row as the fridge list would load it. */
export function item(
  name: string,
  expiresInDays: number,
  extra: Partial<Item> = {},
): Partial<Item> {
  return {
    name,
    purchased_on: inDays(-1),
    expires_on: inDays(expiresInDays),
    ...extra,
  };
}

/** USDA FoodKeeper rows used by the add-item tests. */
export const MILK_SHELF_LIFE = {
  source_id: 101,
  name: 'Milk',
  subtitle: 'plain, reduced-fat, or fat-free',
  keywords: ['milk'],
  storage: 'fridge' as const,
  min_days: 7,
  max_days: 7,
};
