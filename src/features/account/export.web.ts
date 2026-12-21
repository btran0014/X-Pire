import { todayIso } from '@/lib/dates';

import { fetchAllItems } from './all-items';
import { itemsToCsv } from './csv';

/** Web preview: download the CSV through the browser. */
export async function exportItemsCsv(): Promise<number> {
  const items = await fetchAllItems();
  const url = URL.createObjectURL(new Blob([itemsToCsv(items)], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `x-pire-items-${todayIso()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  return items.length;
}
